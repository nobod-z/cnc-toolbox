# UI foundations

**CNC Toolbox** is the user-facing name. Storage keys keep the older `cnc-helper.` prefix.

This file is the source of truth for all current and future UI. The app is a calm workshop instrument, read at arm's length, in bad light, with dirty or gloved hands. The numbers and the dial carry the attention.

**Status.** Implemented: shell, module menu, both themes, the centering and the PCD screen. The code wins where the two differ; fix this file then. The earlier design canvas (cards, orange accent, DM Sans) no longer applies.

## Character

- One flat surface divided by hairlines. No cards, shadows, gradients, glow, glass effects, emoji or hype copy.
- The interface is neutral. One accent, the blue of the result arrow, marks the result and what is being worked on right now. Its only places:
  1. the shift vector on the centering dial (arrow, or a dot for zero shift); the PCD dial has no such element,
  2. the outline of the active field,
  3. the selected marker on the dial: a point in centering, a hole in PCD,
  4. the underline of the selected mode: `Diera` / `Čap`, `Plný kruh` / `Oblúk`,
  5. the keypad's "next" button, `Ďalší bod`, `Ďalšie pole` or `Hotovo`, the only filled button on the screen.
- Everything else stays neutral: X/Y, all other text, the active table row, done marks, the magnitude label beside the arrow, dial lines, and focus rings outside the fields.
- One signature detail: large X and Y numbers next to a crosshair dial in native SVG.
- Status never relies on color alone. Pair it with text or a shape.
- No decorative charts, stat tiles, avatars or filler data.

## Themes and tokens

Dark is the default, light is for bright halls. Define both as CSS custom properties in `src/app/app.css`. Components use variables, never raw colors.

| Variable | Dark | Light | Use |
|---|---|---|---|
| `--bg` | `#0b0c0e` | `#f6f7f8` | Page; text on an accent fill |
| `--raised` | `#17191c` | `#e6e9ec` | Keys, active row, selected option |
| `--raised-hover` | `#212429` | `#d9dde1` | Hovered key |
| `--text` | `#eceef0` | `#111315` | Text, icons, focus ring |
| `--text-muted` | `#adb4bb` | `#3e444a` | Secondary text, major ticks, idle marker outline |
| `--line` | `#7b838b` | `#646b73` | Field lines, frames, dial ring, minor ticks, disabled keys |
| `--line-soft` | `#23262a` | `#d3d7db` | Hairline dividers |
| `--accent` | `#6ea8ff` | `#0b57c9` | The five places above |
| `--warning` | `#f2d565` | `#6b5600` | Result usable but doubtful |
| `--danger` | `#ff8a80` | `#b00030` | Invalid input, no result, hold-to-clear fill |

Text needs at least 4.5:1, meaningful lines and graphics 3:1. The tightest pairs, on `--raised`: accent 7.3 dark and 5.4 light, muted text 8.4 and 8.1. Dial axes are `--line` mixed 80% with `--bg`, just above 3:1, so do not lighten them.

If `--bg` changes, update `src/app/theme.ts`, `index.html` (meta `theme-color`) and the manifest in `vite.config.ts` to match.

## Shape, space, type

- Radius `--radius: 4px` for framed controls and the legend; dial markers are round; rows and keys are square.
- Spacing only from `--space-1` to `--space-5` (4, 8, 12, 16, 24px).
- Touch targets at least 44px; `--touch` is 48px. Keypad keys are 46px high, 54px from 1200 × 840px.
- Font: **Archivo** (variable), bundled from `@fontsource-variable/archivo`. No Google Fonts link: the app is offline-first.
- There is no separate number font. Numbers that change use Archivo with `font-variant-numeric: tabular-nums`; inputs need `font-family: inherit`. Before changing the font, check that it has tabular figures, Slovak diacritics and no gap after the decimal point: a monospace font that printed `0. 015` was rejected.
- Results use a real minus (`−`), as wide as the plus.

| Text | Below 1200px | From 1200px |
|---|---|---|
| X/Y value, weight 500 | 32–52px, by screen width | 60px |
| X/Y from 7 characters | 28px | 44px |
| Reading / angle in the table | 20 / 16px | 22 / 18px |
| Labels, status, options, messages | 13–15px | 16px |
| Module title | 16px, weight 600 | 16px |

## Shell and module menu

The app will have many modules. The menu is built from `src/modules/registry.ts`.

- A 56px top bar at every width: `Menu` button, module name as `h1`, theme toggle. From 900px the brand stands before the name.
- The menu is a native popover under the bar, so the browser handles `Escape`, outside clicks and focus return. Choosing a module closes it.
- Items are links (`#/<id>`) with name and short description. The current one has `aria-current="page"` and a `--raised` fill.
- Search (`Hľadať modul`) ignores case and diacritics. No match: `Žiadny modul nevyhovuje.`
- Show only modules that exist. Show group headings from two groups and search from six modules.

## Module page layout

Reading, typing and the result stay on one screen. Layouts must work at 320px with no horizontal overflow.

| Width | Layout |
|---|---|
| up to 899px | One column, at most 576px wide: result, inputs, picture, tools. Keypad on demand, from the bottom |
| 900–1199px | Picture left, 400px panel right with result, inputs and keypad |
| from 1200px | The same with a 480px panel and larger text |

From 900px the page itself does not scroll. If the panel is too short, it scrolls behind its keypad.

Keypad, dock, result, fields, mode switch, dial lines and hold button are shared by all modules (`src/shared/console/`). The keypad, dial and tools rules in "Centering module" apply to PCD too, unless "PCD module" says otherwise.

## Centering module

**Result.** Title `Posun vretena` and the status. X and Y side by side, axis and `mm` above the value. Below: `Veľkosť`, `Smer` and, from 4 points, `Chyba preloženia`. Then messages.

| Status | Shape | When |
|---|---|---|
| `Vypočítané` | filled dot | Valid result, no doubts |
| `Overiť` | half dot, `--warning` | Valid, but a warning applies |
| `Bez výsledku` | empty dot | No valid result |

- Coordinates through `formatMm`; magnitude and direction through `describeShift`. Do not reimplement either.
- Without a value show a muted `–.–––` with spaced dashes, never one bar that reads as a minus. Screen readers get `bez hodnoty`. Never keep old coordinates. At zero shift there is no direction.
- Space for two lines below the values is reserved, so the table does not jump while typing.

**Fit error** (`fit.ts`). With 4 points show only the largest error: the pattern of errors then depends on the angles alone, so no point can be blamed. From 5 points the table gets a `Chyba (µm)` column. At `RESIDUAL_LIMIT_UM` (20 µm) the result becomes `Overiť`, and if one point stands out it is marked with an icon and `Skontrolujte bod N.` It is a hint, not proof.

**Points.** The framed `Diera` / `Čap` control, then a real `<table>`: `Bod`, `Uhol (°)`, `Odchýlka (µm)`, remove. `+ Pridať bod` puts a point in the middle of the largest gap; 3 to 12 points.

- There are no presets. The module starts with 3 points at 0°, 120° and 240°.
- Exactly one cell is active, angle or reading. It has a 2px accent outline, 3px while focused.
- An empty reading stays empty, without a placeholder: a typed `0` is a measurement.

**Keypad.** Its bar names the target: `Bod N · odchýlka` or `Bod N · uhol`. Keys `7 8 9 / 4 5 6 / 1 2 3 / ± 0 .`, then delete, `−5°`, `+5°`, `Ďalší bod`.

- It types into the active cell. `−5°` and `+5°` work only on angles, `±` only on readings.
- The first key typed into a finished angle replaces it. `Ďalší bod` moves down the same column.
- Cells stay real `<input>` elements with `inputmode="none"`, so a hardware keyboard works and the phone keyboard stays closed. Keys do not steal focus.
- Text stays exactly as typed, including unfinished values such as `-` or `12,`. Accept comma and dot.

**Dial.** `+X` right with `C0°`, `+Y` up, `CCW`. SVG `y` points down while machine `+Y` points up: negate `y`.

- Dragging always snaps to 5° (`ANGLE_STEP_DEG`); there is no setting. Typed angles are never rounded to it.
- Tapping a marker activates its reading, dragging activates its angle. The active marker is larger, ringed and drawn on top. Hit area at least 44px.
- The magnitude label sits beside the arrow tip (`label.ts`): never on a marker or the arrow, and off the X axis where possible, because the line before the number would read as a minus.
- A swipe on the dial outside a marker scrolls the page.

**Tools.** Below the dial: `Legenda` left, `Vymazať` right. The legend is a native popover with its own `Zavrieť`. `Vymazať` needs an uninterrupted 2 s hold by pointer, `Enter` or `Space`; early release shows `Podržte 2 s pre vymazanie`. It restores the starting state: 3 empty points and `Diera`.

## PCD module

**Order.** Phones: result → inputs → dial → done button → table → tools, with the keypad on demand. The dial comes before the table, because 24 rows would push it far down. From 900px: dial and tools left; result, inputs, table and keypad in the panel. On screens at least 800px high the result stays at the top of the panel while the table scrolls under it.

**Result.** Title `Poloha diery N`, status, X and Y of the selected hole through `displayMm`, then `Uhol` and messages. Same statuses, `–.–––` and no old coordinates, as in centering. If one of X and Y needs the smaller size, both get it; from 1200px that size is 40px here, so that `−1234.567` stays on one line.

**Inputs.** `Plný kruh` / `Oblúk`, then a two-column grid. `Rozsah oblúka` exists only for an arc.

- `Priemer` starts empty: coordinates must never come from a size nobody entered. Other defaults: full circle, 6 holes, start 0°, span 180°, center 0 / 0. `Vymazať` returns to them.
- Text stays as typed. `12,` counts as 12, so the result does not flash while a decimal is typed. An empty field or a lone `-` means `Bez výsledku`.
- Missing values are named in a neutral message, wrong ones in a red one and by a red field line.

| Situation | Message |
|---|---|
| Arc above 350° and below 360° (`Overiť`) | `Krajné diery sú veľmi blízko pri sebe, skontrolujte rozsah oblúka.` |
| Arc of exactly 360° (neutral) | `Rozsah 360° sa počíta ako plný kruh.` |

**Keypad.** The bar names the field. The first key replaces a finished value, later ones append. `±` works for the start angle, X0 and Y0; `−5°` and `+5°` for both angles, with the span kept within 5° to 360°; the decimal point is off for the count.

**Table.** `Diera`, `Uhol (°)`, `X (mm)`, `Y (mm)`, `Hotová`, three decimals. The row selects the hole, with a real button in the first cell; the last cell only marks it as done. Up to 899px the columns are sized so that `−1234.567` stays on one line, because a wrapped number is easy to misread. The selected row has a `--raised` fill and a neutral bar.

**Dial.** The crosshair is the center of the circle, not machine zero, and the drawing is not to scale.

- A tap selects the nearest hole and never changes an angle. A tap never scrolls the page on phones. From 900px it scrolls the row into view.
- Dragging snaps to 5°; typed angles are never rounded. A press becomes a drag after 4px. The turn is measured from the press, so the hole does not jump to the finger.

| Mode | Dragged hole | Changes and activates |
|---|---|---|
| `Plný kruh` | hole 1 or the selected one | `Začiatočný uhol`, 0–355° |
| `Oblúk` | hole 1 | `Začiatočný uhol`, 0–355°; the whole arc turns |
| `Oblúk` | the last hole | `Rozsah oblúka`, 5–360° |

- Where two of these are in reach, the selected one wins, else the nearest. A numbered hole that cannot be dragged keeps its own area, so the page scrolls there, as it does anywhere outside a handle.
- **Lock.** While any hole is done, nothing can be dragged. Trying shows `Ťahanie je zamknuté, máte hotové diery. Ručná zmena uhla zruší ich označenie.` for 5 s in its own slot under the dial. The slot always keeps two lines, so the hint covers no hole and moves nothing. Tapping and typing work as before.
- Without a result nothing can be dragged.
- **Arc.** In `Oblúk` the circle from the first hole to the last is a thick muted line, and the rest of it is lightly dashed. Neutral: no accent.
- Marker size follows the distance to the nearest neighbor (`holes.ts`), so all 24 numbers of a full circle fit. Holes too close together become dots; only the selected one keeps its number.
- On small screens 24 markers cannot each have a 44px target. The table rows are the full-size alternative.

**Done marks.** They show which holes are already drilled.

- Tapping the dial or a row never marks a hole. Only two controls do: `Diera N hotová` under the dial, for the selected hole, and the box in each table row, which leaves the selection alone. Both are buttons with `aria-pressed` and a label that does not change.
- Neutral, and never by color alone. Controls: an empty box, or a filled one with a check. Table: the numbers of a done row are also muted. Dial: the marker is filled and has a check on its inner side; crowded dots are only filled.
- A hole both selected and done keeps the accent fill and ring, and has the check.
- Any change of an input or of the mode removes all marks, and returning to the old value does not bring them back: a moved hole must never look drilled. `Vymazať` removes them too.

**Tools.** Only `Vymazať`, on the right. From 900px `Diera N hotová` is in the same row, on the left.

## Keypad on phones

Up to 899px wide, in both orientations, the keypad is hidden until a field is tapped or focused (`useDock.ts`, `console.css`; keep their limits equal). From 900px it is always there with an active field.

- Closed, it takes no room, no field is outlined and it is `inert`. There is no folded bar.
- Only a field opens it. The dial, the point number, table buttons, the mode switch, `Hotová`, the theme, the menu and `Vymazať` never do.
- It closes by `Skryť klávesnicu` on its bar, `Hotovo`, `Escape`, a change of module, or a tap outside the keypad and the fields. The tapped control still does its job. Scrolling and dragging the dial do not close it.
- `Hotovo` replaces the "next" button on the last field: `Stred Y0` in PCD, the last point of either column in centering.
- It slides with `translateY` in 150ms; with `prefers-reduced-motion` it just appears. Switching fields moves nothing.
- A field it would cover is scrolled above it. While it is open, the page has room to scroll its end above it.
- Controls that can end up behind it carry `scroll-margin` with `--dock`. Add new ones to that rule.
- Once the full result is scrolled away, a 48px strip with X and Y stays under the top bar. It is a visual copy, hidden from screen readers.

## Accessibility and motion

- Everything works by keyboard with a visible 3px focus ring: accent in the fields, `--text` elsewhere, `--bg` inside the filled button.
- Native controls: `<button>`, `<a>`, `<input>`, radio groups for segmented controls, popovers for menu and legend.
- Icons are inline stroke SVG, `aria-hidden` next to text, labelled when alone.
- The only motions are the hold-to-clear fill and the keypad slide on phones. Anything else must be functional, brief and respect `prefers-reduced-motion`.

## Writing

Short, plain, factual labels. All user-facing text in Slovak, formal or impersonal; code, comments and docs in English.

| Slovak | Meaning |
|---|---|
| `Vycentrovanie dielu` | Centering module |
| `Diera` | Hole or bore (`mode: 'hole'`) |
| `Čap` | Boss or pin (`mode: 'boss'`) |
| `Odchýlka (µm)` | Dial reading in micrometers |
| `Posun vretena` | Spindle shift |
| `Veľkosť`, `Smer` | Length and direction of the shift |
| `Chyba preloženia` | Largest fit error (`maxResidualUm`) |
| `Vypočítané`, `Overiť`, `Bez výsledku` | Result status |
| `Ďalší bod` | Next point |
| `Rozstupová kružnica` | Bolt circle (PCD) module |
| `Plný kruh`, `Oblúk` | Full circle, arc (`mode: 'circle'`, `'arc'`) |
| `Priemer`, `Počet dier` | Bolt circle diameter, number of holes |
| `Začiatočný uhol` | Angle of hole 1, `+X` = 0°, CCW |
| `Rozsah oblúka` | Arc span from the first hole to the last |
| `Stred X0`, `Stred Y0` | Center of the bolt circle |
| `Poloha diery N` | Coordinates of hole N |
| `Diera N hotová`, `Hotová` | Hole N is drilled (`done`) |
| `Ďalšie pole` | Next field |
| `Hotovo` | Done: closes the keypad on the last field |
| `Skryť klávesnicu` | Hide the keypad |
| `Vymazať` | Clear |
| `Legenda`, `Zavrieť` | Legend and its close button |
| `Svetlý režim`, `Tmavý režim` | Theme toggle; names the theme it switches to (accessible label) |

`narrowArcWarning` also fires for a wide arc with two points almost together, so its text is: `Body sú nevhodne rozložené, výsledok môže byť nepresný.`

## Checking UI changes

`npm run typecheck`, `npm run test`, `npm run build`; both themes at 320 × 568, 375 × 667, 390 × 800 and 1440 × 900 with no overflow or console errors, on phones also scrolled to the end with the keypad open and closed; builds for `/` and `/cnc-toolbox/` work offline.
