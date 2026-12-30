# UI direction

The app should look like equipment on a machine, not like a website. It is read at arm's length, in bad light, with dirty or gloved hands.

**Status.** Implemented: the shell (header, navigation, theme toggle), both themes and all tokens below. Planned for Module 1 (centering): the readout, the dial, probe handles, the shift vector and point inputs. Planned parts are marked.

## Character

Industrial machine control: flat, dense enough to be useful, high contrast, no decoration.

- **Contrast over decoration.** Flat surfaces, 1px lines, corners of 0–2px. No gradients, glow, blobs, shadows, glass effects or emoji.
- **One accent, two placements.** Amber marks (1) the active probe handle and (2) the resultant shift vector, nothing else. Both are planned, so no screen uses `--accent` yet. Buttons, navigation, links, focus rings and warnings do not use it. The app icon shows a shift vector, so it may.
- **One signature detail (planned).** A DRO-style coordinate readout next to a crisp crosshair dial in native SVG. Everything around it stays quiet.
- **Status never relies on color alone.** Pair it with text or a shape.

## Themes and tokens

Dark is the default. Light is for bright halls and daylight. Both are defined as CSS custom properties in `src/app/app.css`; components use the variables, never raw colors.

| Variable | Dark | Light | Use |
|---|---|---|---|
| `--bg` | `#101214` | `#f3f4f5` | Page |
| `--surface` | `#1a1d21` | `#ffffff` | Bars, panels |
| `--text` | `#f2f4f5` | `#111417` | Text, icons, focus ring, active navigation |
| `--text-muted` | `#b0b8bf` | `#454d54` | Secondary text |
| `--line` | `#6b757e` | `#737c84` | Borders |
| `--accent` | `#ffa31a` | `#b34700` | Planned: active probe handle, shift vector |
| `--touch` | `48px` | same | Minimum height of buttons and navigation links |
| `--font-ui` | system UI stack | same | All text |

Text needs a contrast ratio of at least 4.5:1. Lines and graphics that carry meaning need 3:1. If `--bg` changes, also update `src/app/theme.ts`, `index.html` and the manifest in `vite.config.ts`.

## Readout (DRO, planned)

- Use `font-variant-numeric: tabular-nums`, so digits do not jump while values change.
- Show millimeters through `formatMm` (already in `src/modules/centering/math.ts`): three decimals and an explicit sign, such as `+0.015`.
- Use a decimal point, not the Slovak comma, to match machine controls. Number inputs must accept both.
- Show X and Y on separate lines, with the axis letter first and the unit visible.
- When the shift reads `0.000`, do not show a direction.

## Dial (planned)

- Native SVG with pointer events: circle, crosshair, ticks. `C0` is on the right and angles grow counterclockwise.
- SVG `y` points down while machine `+Y` points up, so negate `y` when drawing.
- Handles need a hit area of at least 44px, even if the visible mark is smaller. Every drag action also needs a keyboard or input alternative.

## Interaction and layout

- Touch targets are at least 44px; the shell uses `--touch: 48px`.
- Everything works by keyboard, with a visible focus ring.
- Below 800px, navigation is a horizontal strip under the header. From 800px it is a left column.
- If motion is ever added, respect `prefers-reduced-motion`.

## Slovak glossary

Use these terms exactly. Address the user formally or impersonally. The shell already uses the module name and the theme labels; the other terms are for the Module 1 UI.

| Slovak | Meaning |
|---|---|
| `Vycentrovanie dielu` | Centering module |
| `Diera` | Hole or bore (`mode: 'hole'`) |
| `Čap` | Boss or pin (`mode: 'boss'`) |
| `Odchýlka (µm)` | Dial reading in micrometers |
| `Posun vretena` | Spindle shift |
| `Vymazať` | Clear or delete |
| `Ovalita / max. chyba` | `maxResidualUm` |
| `Svetlý režim`, `Tmavý režim` | Theme toggle; names the theme it switches to |

`narrowArcWarning` also fires for a wide arc with two points almost together. Its text should therefore talk about poorly distributed points, not only about a narrow arc. Suggested: `Body sú nevhodne rozložené, výsledok môže byť nepresný.`
