# UI direction

**CNC Toolbox** is the user-facing name. Storage keys keep the older `cnc-helper.` prefix.

The app is a calm workshop tool: modern minimalism with the precision of machine control equipment. It is read at arm's length, in bad light, with dirty or gloved hands. Every screen should feel quiet, so the numbers and the dial carry the attention.

**Status.** The shell (header, navigation, theme toggle), both themes, the tokens and the Module 1 (centering) screen are implemented. The principles below describe the direction for all current and future UI.

## Character

Calm, modern-minimalist workshop UI: breathing room, flat surfaces, high contrast, no decoration.

- **Breathing room over density.** Generous, consistent spacing on a single scale. Group with space first, lines second.
- **Surfaces over shadows.** Three subtle surface layers, separated by tone and hairlines. No gradients, glow, blobs, glass effects or emoji.
- **Hairlines over heavy borders.** Dividers are 1px and low in contrast. Borders on controls stay visible; decorative edges fade.
- **Contrast where it counts.** Text and meaningful graphics meet the contrast rules below; everything else steps back.
- **Two accent roles, nothing more.** Industrial amber/orange marks (1) what is selected or focused: active module, pressed preset, checked segment, active probe handle and its point number, focus rings; and (2) the resultant shift vector with its callout. Not idle buttons, links, headings, readout digits or warnings.
- **One signature detail.** A DRO-style coordinate readout next to a crisp crosshair dial in native SVG. Everything around it stays quiet.
- **Status never relies on color alone.** Pair it with text or a shape.
- **Corners of 0–2px.** Sharp, technical edges.

## Surfaces

Three layers in both themes, told apart by tone and a 1px hairline, never by shadow:

1. **Canvas** (`--bg`): the page behind everything.
2. **Card** (`--surface`): header, navigation and panels.
3. **Inset** (`--inset`): what you read from or type into: inputs, segmented controls, dial face, readout frame.

Card edges are decorative and use `--line-soft`. Edges of controls use `--line`. Dividers between rows use `--line-soft`.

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
| `--line-soft` | `#30363c` | `#c9ced3` | Card edges, hairline dividers |
| `--accent` | `#ffa31a` | `#b34700` | Selection, focus, shift vector |
| `--on-accent` | `#101214` | `#ffffff` | Text on an accent fill |
| `--warning` | `#ffe066` | `#6b5600` | Result is usable but doubtful |
| `--danger` | `#ff8a80` | `#b00030` | Invalid input, no result, hold-to-clear fill |
| `--touch` | `48px` | same | Minimum height of buttons and navigation links |
| `--font-ui` | system UI stack | same | All text |

Text needs a contrast ratio of at least 4.5:1. Lines and graphics that carry meaning need 3:1. If `--bg` changes, also update `src/app/theme.ts`, `index.html` and the manifest in `vite.config.ts`.

## Spacing and layout

- Use one spacing scale for padding, gaps and rhythm: `--space-1` to `--space-6` (4, 8, 12, 16, 24, 32px) in `app.css`. Do not add one-off values.
- Layouts must work at **320px wide with no horizontal overflow**. Wrap, stack or shrink; never clip a value.
- Below 800px, navigation is a horizontal strip under the header. From 800px it is a left column.
- The centering module has one column below 1000px and two columns from there.
- Touch targets are at least 44px; the shell uses `--touch: 48px`.
- Everything works by keyboard, with a visible focus ring.

## Readout (DRO)

- Use `font-variant-numeric: tabular-nums`, so digits do not jump while values change.
- Show millimeters through `formatMm` (already in `src/modules/centering/math.ts`): three decimals and an explicit sign, such as `+0.015`.
- Use a decimal point, not the Slovak comma, to match machine controls. Number inputs must accept both.
- Show X and Y on separate lines, with the axis letter first and the unit in its own aligned column, separated from the next row by a hairline.
- The digits sit in an inset frame and are the largest text on the screen.
- Under the frame, `Veľkosť` (length of the shift) and `Smer` (degrees counterclockwise from +X). Both come from `describeShift` in `shift.ts`, which the dial uses too.
- The card header carries the status as text in a bordered tag: `OK`, `Overiť` (usable but doubtful) or `Bez výsledku`.
- When the shift reads `0.000`, do not show a direction. The dial draws a dot in the center.
- Without a valid result both axes show `—` and a message names the points to fix. Old coordinates are never kept.
- `Ovalita / max. chyba` appears from 4 points. From 20 µm (`RESIDUAL_LIMIT_UM` in `ResultPanel.tsx`) it turns `--warning` and adds a message.

## Dial

- Native SVG with pointer events. Layers from quiet to loud: minor ticks every 5°, major ticks every 30°, thin crosshair, center reticle, probe handles, shift vector.
- Dial lines use `vector-effect: non-scaling-stroke`, so they stay crisp at every size. Below 480px the dial text is enlarged.
- `+X` is to the right and `+Y` is up. `C0°` sits on `+X`, and angles grow counterclockwise.
- SVG `y` points down while machine `+Y` points up, so negate `y` when drawing.
- An idle handle is an outlined disc. The active one is larger, filled and ringed, so it differs by shape as well as color.
- A shift above zero gets an arrow, long enough to clear the reticle, and a millimeter callout on the opposite side of the center, where it never covers the arrow.
- A swipe that starts on the dial outside a handle scrolls the page; one that starts on a handle drags it. Native scroll is never blocked outside an active handle drag.
- Handles need a hit area of at least 44px, even if the visible mark is smaller. Every drag action also needs a keyboard or input alternative; for the dial it is the angle inputs.
- The active handle is drawn on top, so its number stays readable. Other handles closer than about 15° cover each other; the point list shows every angle, and selecting a row brings its handle to the front.
- The snap step (`5°`, `15°`, `Voľne`) applies only to dragging, never to typed angles. A press becomes a drag after 4px, so a tap only selects.
- The vector shows direction exactly and length only roughly, because the length is clamped to stay inside the dial.

## Point inputs

- Readings are signed micrometers (`µm`). Text stays exactly as typed, including unfinished values such as `-` or `12,`. The placeholder `0` does not count as a reading.
- Keep the `±` button: the iOS decimal keypad has no minus key.
- A preset clears the readings, because they belong to the old angles.
- Choose `Diera` (hole) or `Čap` (boss) as a segmented control. The selected segment uses the accent.
- `Vymazať` needs an uninterrupted 2 s hold by pointer, `Enter` or `Space`, and resets points, mode and snap. An early release shows `Podržte 2 s pre vymazanie`.

## Motion

- The only motion is the hold-to-clear fill. It shows time left, so it also runs with `prefers-reduced-motion`.
- Any further motion must be functional, brief, and respect `prefers-reduced-motion`.

## Writing

- Short, plain, factual labels. No hype copy.
- Slovak for all user-facing text; English only in code, comments and docs.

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
