# UI direction

**CNC Toolbox** is the user-facing name. Storage keys keep the older `cnc-helper.` prefix.

The app should look like equipment on a machine, not like a website. It is read at arm's length, in bad light, with dirty or gloved hands.

**Status.** Everything below is implemented: the shell (header, navigation, theme toggle), both themes, all tokens and the Module 1 (centering) screen.

## Character

Industrial machine control: flat, dense enough to be useful, high contrast, no decoration.

- **Contrast over decoration.** Flat surfaces, 1px lines, corners of 0–2px. No gradients, glow, blobs, shadows, glass effects or emoji.
- **One accent, two roles.** Industrial amber marks (1) what is selected or focused: active module, pressed preset, checked segment, active probe handle and its point number, focus rings; and (2) the resultant shift vector with its callout. Nothing else: not idle buttons, links, headings, readout digits or warnings.
- **One signature detail.** A DRO-style coordinate readout next to a crisp crosshair dial in native SVG. Everything around it stays quiet.
- **Status never relies on color alone.** Pair it with text or a shape.

## Surfaces

Three levels in both themes, told apart by tone and a 1px line, never by shadow:

1. **Canvas** (`--bg`): the page behind everything.
2. **Card** (`--surface`): header, navigation and panels.
3. **Inset** (`--inset`): what you read from or type into: inputs, segmented controls, dial face, readout frame.

Card edges are decorative and use `--line-soft`. Edges of controls use `--line`.

## Themes and tokens

Dark is the default. Light is for bright halls and daylight. Both are defined as CSS custom properties in `src/app/app.css`; components use the variables, never raw colors.

| Variable | Dark | Light | Use |
|---|---|---|---|
| `--bg` | `#101214` | `#e3e6e9` | Canvas |
| `--surface` | `#1c2024` | `#ffffff` | Cards, bars |
| `--inset` | `#090a0c` | `#f1f3f5` | Inset controls |
| `--text` | `#f2f4f5` | `#111417` | Text, icons |
| `--text-muted` | `#b0b8bf` | `#454d54` | Secondary text, major ticks |
| `--line` | `#6b757e` | `#737c84` | Control borders, minor ticks |
| `--line-soft` | `#30363c` | `#c9ced3` | Card edges |
| `--accent` | `#ffa31a` | `#b34700` | Selection, focus, shift vector |
| `--on-accent` | `#101214` | `#ffffff` | Text on an accent fill |
| `--warning` | `#ffe066` | `#6b5600` | Result is usable but doubtful |
| `--danger` | `#ff8a80` | `#b00030` | Invalid input, no result, hold-to-clear fill |
| `--touch` | `48px` | same | Minimum height of buttons and navigation links |
| `--font-ui` | system UI stack | same | All text |

Text needs a contrast ratio of at least 4.5:1. Lines and graphics that carry meaning need 3:1. If `--bg` changes, also update `src/app/theme.ts`, `index.html` and the manifest in `vite.config.ts`.

## Readout (DRO)

- Use `font-variant-numeric: tabular-nums`, so digits do not jump while values change.
- Show millimeters through `formatMm` (already in `src/modules/centering/math.ts`): three decimals and an explicit sign, such as `+0.015`.
- Use a decimal point, not the Slovak comma, to match machine controls. Number inputs must accept both.
- Show X and Y on separate lines, with the axis letter first and the unit in its own aligned column.
- The digits sit in an inset frame and are the largest text on the screen.
- Under the frame, `Veľkosť` (length of the shift) and `Smer` (degrees counterclockwise from +X). Both come from `describeShift` in `shift.ts`, which the dial uses too.
- The card header carries the status as text in a bordered tag: `OK`, `Overiť` (usable but doubtful) or `Bez výsledku`.
- When the shift reads `0.000`, do not show a direction. The dial draws a dot in the center.
- Without a valid result both axes show `—` and a message names the points to fix. Old coordinates are never kept.
- `Ovalita / max. chyba` appears from 4 points. From 20 µm (`RESIDUAL_LIMIT_UM` in `ResultPanel.tsx`) it turns `--warning` and adds a message.

## Dial

- Native SVG with pointer events. Layers from quiet to loud: minor ticks every 5°, major ticks every 30°, thin crosshair, center reticle, probe handles, shift vector.
- An idle handle is an outlined disc. The active one is larger, filled and ringed, so it differs by shape as well as color.
- A shift above zero gets an arrow, long enough to clear the reticle, and a millimeter callout on the opposite side of the center, where it never covers the arrow.
- `C0` is on the right and angles grow counterclockwise.
- SVG `y` points down while machine `+Y` points up, so negate `y` when drawing.
- A swipe that starts on the dial outside a handle scrolls the page; one that starts on a handle drags it.
- Handles need a hit area of at least 44px, even if the visible mark is smaller. Every drag action also needs a keyboard or input alternative; for the dial it is the angle inputs.
- The active handle is drawn on top, so its number stays readable. Other handles closer than about 15° cover each other; the point list shows every angle, and selecting a row brings its handle to the front.
- The snap step (`5°`, `15°`, `Voľne`) applies only to dragging, never to typed angles. A press becomes a drag after 4px, so a tap only selects.
- The vector shows direction exactly and length only roughly, because the length is clamped to stay inside the dial.

## Point inputs

- Readings are signed micrometers. Text stays exactly as typed, including unfinished values such as `-` or `12,`. The placeholder `0` does not count as a reading.
- Keep the `±` button: the iOS decimal keypad has no minus key.
- A preset clears the readings, because they belong to the old angles.
- `Vymazať` needs an uninterrupted 2 s hold by pointer, `Enter` or `Space`, and resets points, mode and snap. An early release shows `Podržte 2 s pre vymazanie`.

## Interaction and layout

- Touch targets are at least 44px; the shell uses `--touch: 48px`.
- Everything works by keyboard, with a visible focus ring.
- Below 800px, navigation is a horizontal strip under the header. From 800px it is a left column.
- The centering module has one column below 1000px and two columns from there.
- The only motion is the hold-to-clear fill. It shows time left, so it also runs with `prefers-reduced-motion`. Any decorative motion must respect that setting.

## Slovak glossary

Use these terms exactly. Address the user formally or impersonally.

| Slovak | Meaning |
|---|---|
| `Vycentrovanie dielu` | Centering module |
| `Diera` | Hole or bore (`mode: 'hole'`) |
| `Čap` | Boss or pin (`mode: 'boss'`) |
| `Odchýlka (µm)` | Dial reading in micrometers |
| `Posun vretena` | Spindle shift |
| `Vymazať` | Clear or delete |
| `Ovalita / max. chyba` | `maxResidualUm` |
| `Veľkosť`, `Smer` | Length and direction of the shift |
| `OK`, `Overiť`, `Bez výsledku` | Result status |
| `Svetlý režim`, `Tmavý režim` | Theme toggle; names the theme it switches to |

`narrowArcWarning` also fires for a wide arc with two points almost together. Its text therefore talks about poorly distributed points, not only about a narrow arc: `Body sú nevhodne rozložené, výsledok môže byť nepresný.`
