# Architecture

A toolbox of independent workshop modules inside one small shell. Everything runs in the browser and works without a network. There is no backend.

## Structure

| Path | Responsibility |
|---|---|
| `src/app/` | Shell: layout, navigation, theme |
| `src/modules/registry.ts` | List of modules; the only place the shell learns about them |
| `src/modules/menu.ts` | Grouping and search for the module menu |
| `src/modules/<id>/` | One module: its component, pure logic and tests |
| `src/shared/` | Code used by both the shell and modules |
| `src/shared/console/` | Console parts used by several modules; see "Shared console" |

Dependencies point one way: `app` → `modules` → `shared`. Modules do not import from `app` or from each other. Tests follow the same rule. Logic that can be wrong (math, parsing) lives in pure `.ts` files without React, next to its tests.

## Module registry

`ModuleDefinition` has these fields:

| Field | Meaning |
|---|---|
| `id` | Stable id, used in the URL hash (`#/centering`) and as `<name>` in storage keys |
| `name`, `shortDescription` | Slovak UI copy |
| `group` | Slovak menu heading |
| `requiresAuth: boolean` | The shell refuses to render the module while no auth provider exists |
| `component` | React component without props |

To add a module, create `src/modules/<id>/` and add one entry to `modules`. Navigation uses plain hash links, so static hosting needs no rewrite rules. An empty or unknown hash shows `defaultModule`.

Registered modules are `centering` (default) and `pcd`.

`src/modules/centering/`:

| File | Responsibility |
|---|---|
| `math.ts` | Solver; see "Centering math". Re-exports `formatMm` from the shared console |
| `shift.ts` | Shift as displayed: magnitude and direction |
| `fit.ts` | Fit error as displayed, from the solver's residuals: largest error, 20 µm limit, likely wrong point from 5 points |
| `label.ts` | Placement of the magnitude label on the dial, clear of the markers and the arrow |
| `state.ts` | State, reducer, stored-state validation, call into the solver |
| `CenteringModule.tsx` | Wires state, persistence and layout; the other `.tsx` files are its parts |

The result is computed on every render and never stored. Missing or invalid text reaches the solver as `NaN`, so it returns `NON_FINITE_INPUT` with the ids of those points. `state.ts` repeats the solver's 0.5° duplicate limit to name the colliding points; a test fails if the two drift apart.

`src/modules/pcd/`:

| File | Responsibility |
|---|---|
| `math.ts` | Hole coordinates on a circle or an arc; see "PCD math" |
| `state.ts` | Inputs as text, done marks, defaults, stored-state validation, call into the solver, messages and the 350° warning limit |
| `holes.ts` | Size, numbering and hit test of the hole markers |
| `drag.ts` | Dial dragging: which hole moves which input, the pick among overlapping holes, the new text |
| `angle.ts` | Angle as displayed |
| `PcdModule.tsx` | Wires state, persistence, selection and layout; the other `.tsx` files are its parts |

Inputs are stored exactly as typed. `done` holds the zero-based indices of the drilled holes. They mean something only for the geometry they were marked on, so change inputs and mode only through `changeGeometry`, which empties `done`. The selected hole is not stored, and falls back to the last hole when the count drops.

### Shared console

`src/shared/console/`:

| File | Responsibility |
|---|---|
| `input.ts` | Parsing typed numbers, angle normalization, 5° step |
| `keys.ts` | Text editing done by the on-screen keypad |
| `format.ts` | `formatMm`, and `displayMm` with a real minus |
| `hold.ts`, `HoldButton.tsx` | The 2 s hold |
| `useDock.ts` | Hooks for the phone keypad: `useKeypad` decides whether it is on screen, `useScrolledAway` when the compact X/Y strip shows |
| `Keypad.tsx`, `Readout.tsx`, `Segmented.tsx`, `StatusMessage.tsx` | Keypad, large and compact X/Y with the status, mode switch, messages |
| `console.css` | Layout and styles of the above. A module imports it before its own CSS |

- CSS classes here start with `ctr-`, read as "console". Classes of a new module need their own prefix, such as `pcd-`. `centering.css` shares the `ctr-` prefix for historical reasons.
- All module CSS is loaded at once, so a module must scope its changes to shared classes, for example `.pcd .ctr-tools`.

## PWA and caching

- `vite-plugin-pwa` generates a Workbox service worker that precaches the build output matched by `globPatterns` in `vite.config.ts` (js, css, html, svg, png, ico, woff2) and the manifest. After the first visit the app starts offline. A new asset type must be added to that list, or it will be missing offline.
- The service worker's URL and scope follow the base path. The manifest uses relative URLs (`./`, `icon-192.png`), which resolve against its own address, so they need no base path.
- Updates install in the background (`autoUpdate`, `skipWaiting`, `clientsClaim`) and appear the next time the app is opened or reloaded. The page is never reloaded by force, because that could wipe a measurement in progress. For this reason, do not use `virtual:pwa-register`.
- Import modules statically, not with `lazy()`. A new service worker deletes the old cache, so an open page could no longer load an old chunk.
- Service workers need HTTPS or `localhost`. Opening the app from a phone through `http://<LAN address>` works, but without offline support.
- `public/icon.svg` is the icon source. After changing it, re-render `icon-192.png`, `icon-512.png` and `apple-touch-icon.png` (180 px). Keep the art inside the central 80% circle, because the 512 px file is also the maskable icon.

## Base path and deployment

- `VITE_BASE_PATH` is the folder the app is served from. `normalizeBasePath` in `vite.config.ts` adds the missing slashes, treats empty as `/` and fails the build on anything that is not a plain folder path. One build works only under the path it was built for, and `vite preview` needs the same value.
- Never write a root-absolute URL such as `/icon.svg` in TypeScript or in the manifest; it would break under a subfolder. Use a relative URL, an asset import or `import.meta.env.BASE_URL`.
- `.github/workflows/deploy-pages.yml` typechecks, tests, builds and deploys to GitHub Pages on every push to `main`. It sets `VITE_BASE_PATH` to `/` for a repository named `*.github.io`, otherwise to `/<repository>/`. First-time setup is in `README.md`.

## Tests

Vitest runs in plain Node. A test that needs a DOM, such as `HoldButton.test.ts`, starts with `// @vitest-environment happy-dom`.

## Persistence

App code reaches `localStorage` only through `readStored` and `writeStored` in `src/shared/storage.ts`. The one exception is an inline script in `index.html`, which reads the theme key to set the theme before first paint.

- Keys look like `cnc-helper.<name>.v<N>`. Keys in use: `cnc-helper.theme.v1`, `cnc-helper.centering.v1` (points as angle and typed reading, mode; a `snap` field from older versions is ignored) and `cnc-helper.pcd.v1` (mode, the six inputs as typed and `done`; a missing or damaged `done` loses only the marks, never the inputs). The prefix matters because sites on one origin share storage. It keeps the old project name `cnc-helper` on purpose: renaming it would orphan saved data.
- Values are JSON. The caller passes a `parse` function that validates the value or returns `undefined`.
- Missing, corrupted or blocked storage yields the fallback, and `writeStored` returns `false` when saving fails. The app must keep working in memory; the modules also tell the user that nothing is being saved.
- When the stored shape changes incompatibly, bump `v<N>`. If the old data is worth keeping, read the old key once and convert it.
- If the theme key or its format changes, update the inline script too.

## Adding a backend or auth later

Nothing below exists yet. Build it only when a module needs it.

- **Auth:** add a provider in `src/app/` and replace the `requiresAuth` branch in `App.tsx` with a session check. Hiding a module in the client is not security; the server must authorize every request.
- **API:** put one client in `src/shared/`, configured by the `VITE_*` variables listed in `.env.example`. Validate responses like any other untrusted input.
- **Sync:** `localStorage` stays the offline copy. Modules keep calling `src/shared/`, so the storage behind it can change without touching module code.
- **Caching:** the service worker precaches build assets only. API responses need an explicit caching decision, and private data must not be cached by default.

## Centering math

Implemented in `src/modules/centering/math.ts`. A dial indicator is mounted in the spindle and touches a round feature at several angles. The result is the spindle move that brings it to the feature center.

### Conventions

- Machine view from above: `+X` right, `+Y` up. `C0` lies on `+X` and angles grow counterclockwise.
- The angle is that of the contact point on the feature.
- `deviationUm` is in micrometers: `15` means `+0.015 mm`. `+` means the plunger is more compressed.
- `mode` is `'hole'` (Diera) or `'boss'` (Čap).
- The output is a relative move of the spindle from its current position.
- `solveCentering(mode, points)` never throws. It returns `{ ok: true, ... }` with the shift, `dialZeroUm` (`d0`), residuals and `narrowArcWarning`, or `{ ok: false, error: { code, pointIds } }`.

### Fit

For N ≥ 3 points, ordinary least squares fits

```
y_i = d0 + a·cos(θ_i) + b·sin(θ_i)      [µm]
```

`d0` absorbs the arbitrary dial zero, so adding a constant to every reading changes nothing else.

The code subtracts the means of `cos`, `sin` and `y` first. This removes `d0` and leaves a 2×2 system that is equivalent to the 3×3 normal equations. With `S` as the 2×2 scatter matrix of the centered `cos` and `sin`:

```
S · [a, b]ᵀ = [Σ cos'·y', Σ sin'·y']ᵀ
d0 = mean(y) − a·mean(cos) − b·mean(sin)
```

### Shift

| Mode | `s` | Reason |
|---|---|---|
| `hole` | −1 | Compressed on `+X`: the wall is closer there, so move `−X` |
| `boss` | +1 | Compressed on `+X`: the boss protrudes there, so move `+X` |

```
shiftXMm = s·a / 1000      shiftRadiusMm = hypot(shiftXMm, shiftYMm)
shiftYMm = s·b / 1000      shiftAngleDeg = atan2(shiftYMm, shiftXMm) in [0, 360)
```

The angle is `0` when the radius is below 1e-9 mm, where direction has no meaning.

### Residuals

For N ≥ 4, `r_i = y_i − ŷ_i` and `maxResidualUm = max|r_i|`. For N = 3 the fit is always exact, so `residuals` and `maxResidualUm` are `null`.

### Geometry checks

Checks run in this order. Angles are reduced to `[0, 360)` after step 2.

1. Fewer than 3 points → `TOO_FEW_POINTS`.
2. `NaN` or `Infinity` in any angle or reading → `NON_FINITE_INPUT`, with the ids of the offending points.
3. Fewer than 3 distinct angles → `SINGULAR_GEOMETRY`. Angles less than 0.5° apart count as one, also across 0°/360°.
4. `errorGain` above 1000 (1 µm of noise could move the center by about 1000 µm) → `SINGULAR_GEOMETRY`.
5. Readings so large that the results overflow → `NON_FINITE_INPUT`, without ids.
6. `errorGain` above 10 (1 µm of noise could move the center by about 10 µm), or angular span below 60° → valid result with `narrowArcWarning: true`.

```
errorGain = sqrt(N / (3·λmin))      λmin = smaller eigenvalue of S
span      = 360° − largest gap between neighboring angles
```

`errorGain` tells roughly how many micrometers of center error one micrometer of reading noise causes in the worst direction. The factor N/3 stops repeated readings at the same poor positions from hiding bad geometry. Reference values:

| Angles | `errorGain` | Outcome |
|---|---|---|
| 0, 120, 240 | 0.8 | valid |
| 0, 90, 180 | 1.2 | valid |
| 0, 30, 60 | 9.1 | valid |
| 0, 10, 20 | 81 | warning |
| 0, 1, 180 | 81 | warning |
| 0, 5, 10 | 322 | warning |
| 0, 1, 2 | about 8000 | singular |

Three distinct angles on a circle are never collinear, so only duplicate or nearly duplicate angles are singular. Identical readings at good angles are valid and mean zero shift.

### Limits

- The model is first order: it assumes the eccentricity is much smaller than the feature radius. After a large first correction, measure again.
- `maxResidualUm` mixes form error with reading error. It is a deviation from the fitted circle, not peak-to-peak ovality.
- Four points at 90° cannot see ovality whose axes lie at 45° to them.
- With 4 points but only 3 distinct angles (0, 120, 240, 360), the residual shows only how well the repeated reading agrees.
- With 3 points, form error goes unnoticed and ends up in the shift.

### Display

`formatMm` (`src/shared/console/format.ts`) prints three decimals with an explicit sign: `+0.015`, `-0.015`. Anything that rounds to zero is `0.000`. Halves round away from zero, and non-finite values print `—`.

## PCD math

Implemented in `src/modules/pcd/math.ts`. `solvePcd(input)` returns the centers of N holes spaced evenly on a bolt circle or an arc.

- Same machine view as centering: `+X` right, `+Y` up, 0° on `+X`, angles grow counterclockwise. Hole 1 lies at the start angle.
- Lengths are in millimeters. The input is the diameter; a caller that has a radius doubles it.
- `spanDeg` defaults to 360, a full circle. Anything smaller is an arc with a hole on both ends.

```
step = 360 / N            full circle
step = span / (N − 1)     arc
θ_i  = start + i·step     i = 0 … N−1, wrapped to [0, 360)
x_i  = X0 + D/2·cos(θ_i)
y_i  = Y0 + D/2·sin(θ_i)
```

Coordinates are not rounded; round only for display. The function never throws. It returns `{ ok: true, holes }` or `{ ok: false, error: { code, fields } }`. Checks run in this order:

1. `NaN` or `Infinity` in any input → `NON_FINITE_INPUT`, with all offending fields. Pass missing text as `NaN`.
2. Diameter of zero or less → `INVALID_DIAMETER`.
3. N not a whole number from 3 to 24 → `INVALID_COUNT`.
4. Span not above 0 and at most 360 → `INVALID_SPAN`.
5. Inputs so large that the coordinates overflow → `NON_FINITE_INPUT`, without fields.

The math does not know the hole size, so it cannot tell when holes overlap. An arc just under 360° puts the last hole almost on the first.
