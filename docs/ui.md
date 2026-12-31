# UI foundations

**CNC Toolbox** is the user-facing name. Storage keys keep the older `cnc-helper.` prefix.

This file is the source of truth for all current and future UI. The app is a calm workshop tool, read at arm's length, in bad light, with dirty or gloved hands. The numbers and the dial carry the attention.

**Status.** Implemented: shell, module menu, both themes and the centering screen.

Visual reference: the "Combined" and "Style handoff" frames on the design canvas, <https://claude.ai/artifact/FWXgWAg22JAKBf6gze3sVK> (private to the owner). This file and the code win over the canvas.

## Character

- Flat, rounded surfaces told apart by tone. No shadows, gradients, glow, glass effects, emoji or hype copy.
- One accent (orange), two roles: (1) what is selected or focused, (2) the resultant shift vector. Nothing else.
- One signature detail: large X and Y numbers above a crosshair dial in native SVG.
- Status never relies on color alone. Pair it with text or a shape.
- No decorative charts, stat tiles, avatars or filler data.

## Themes and tokens

Dark is the default, light is for bright halls. Define both as CSS custom properties in `src/app/app.css`. Components use variables, never raw colors.

| Variable | Dark | Light | Use |
|---|---|---|---|
| `--bg` | `#131314` | `#f2f2f3` | Page |
| `--side` | `#181819` | `#ffffff` | Sidebar, phone header |
| `--surface` | `#1c1c1e` | `#ffffff` | Cards |
| `--inset` | `#242426` | `#ececee` | Buttons, table rows, selected menu item |
| `--text` | `#f5f5f6` | `#141416` | Text, icons |
| `--text-muted` | `#a1a1a6` | `#56565c` | Secondary text, major ticks |
| `--line` | `#74747b` | `#77777e` | Input borders, dial ring, handle outlines, minor ticks |
| `--line-soft` | `#333336` | `#dcdce0` | Hairline dividers |
| `--accent` | `#ff8a50` | `#b8470f` | Selection, focus, shift vector |
| `--on-accent` | `#161210` | `#ffffff` | Text on an accent fill |
| `--warning` | `#ffe066` | `#6b5600` | Result usable but doubtful |
| `--danger` | `#ff8a80` | `#b00030` | Invalid input, no result, hold-to-clear fill |

Text needs at least 4.5:1, meaningful lines and graphics 3:1. In light theme `--accent` on `--inset` is 4.51:1, so do not lighten either. Buttons are filled and borderless; their label identifies them.

If `--bg` changes, update `src/app/theme.ts`, `index.html` (meta `theme-color`) and the manifest in `vite.config.ts` to match.

## Shape, space, type

- Radius: cards `14px`, controls and table rows `12px`, tags `8px`, dial handles round.
- Spacing only from `--space-1` to `--space-6` (4, 8, 12, 16, 24, 32px). Card padding 16px, gap between cards 12px.
- Touch targets at least 44px; buttons use `--touch: 48px`, keypad keys 56px.
- Font: **DM Sans**, bundled from `@fontsource-variable/dm-sans`. No Google Fonts link: the app is offline-first.
- Sizes: page title 24/600, card title 16/600, body 16, table reading 20/600, keypad 22, labels and tags 13, result 56/600.
- DM Sans has no tabular figures. Changing numbers (readout, inputs, dial) use `--font-num` (system UI) with `font-variant-numeric: tabular-nums`.

## Shell and module menu

The app will have many modules. The menu is built from `src/modules/registry.ts`; add a `group` field (Slovak heading) to `ModuleDefinition`.

- From 800px: left sidebar 220px with brand, theme toggle, search, then modules under group headings.
- Below 800px: header with a `Menu` button (`aria-expanded`), brand and theme toggle. The button shows the same search and list; choosing a module or pressing `Escape` closes it.
- Items are links (`#/<id>`). The current one has `aria-current="page"`, `--inset` fill, weight 600 and a 3px accent bar on the left.
- Search (`Hľadať modul`) ignores case and diacritics. No match: `Žiadny modul nevyhovuje.`
- Show only modules that exist. Show group headings from two groups and search from six modules.
- Bracketed names on the canvas (`[Závity]`, `[Tolerancie]`, ...) are examples. Never ship them.

## Module page layout

Every module follows this order:

1. Title.
2. **Result**: large numbers and a status tag.
3. **Picture**: one SVG that explains the result, if it helps.
4. **Inputs**: table, keypad.
5. Legend and the destructive action last.

From 1000px: two columns (result and picture left, inputs right). Below that: one column in the order above. Layouts must work at 320px with no horizontal overflow.

## Centering module

**Result card.** Title `Posun vretena` and the status tag (`OK`, `Overiť`, `Bez výsledku`). X and Y on their own rows, each between hairlines: axis letter left, value right-aligned, unit `mm`. Below: `Veľkosť` and `Smer`.

- Millimeters through `formatMm`; magnitude and direction through `describeShift`. Do not reimplement either.
- Without a valid result show `—`; never keep old coordinates. At `0.000` show no direction.
- Under the result: `Ovalita / max. chyba` (from 4 points) and the status messages, as today in `ResultPanel.tsx`.

**Dial card.** Title `Rozloženie bodov`, the dial, then presets `3×120°`, `4×90°`, `Oblúk 180°` and the drag snap control (`5°`, `15°`, `Voľne`).

- Dial face `--bg` with a `--line` ring, ticks, thin crosshair, center mark. `+X` right with `C0°`, `+Y` up, `CCW`.
- SVG `y` points down while machine `+Y` points up: negate `y`.
- Idle handle: `--inset` disc with `--line` outline. Active handle: accent fill, larger or ringed, drawn on top. Hit area at least 44px.
- Shift vector in accent with its mm callout on the opposite side of the center; a dot when zero.
- Keep dragging. A swipe on the dial outside a handle scrolls the page.

**Points card.** Title `Merané body`, the `Diera` / `Čap` segmented control, then a real `<table>` (`Bod`, `Uhol (°)`, `Odchýlka (µm)`) with rows as rounded `--inset` strips. Selecting a row selects its handle. Angles stay editable. Keep add and remove point.

**Keypad card.** `Bod N`, `−5°`, `+5°`; keys `1`–`9`, `±`, `0`, `.`; `Zmazať znak`, `Ďalší bod`. It types into the selected reading.

- Readings stay real `<input>` elements with `inputmode="none"`, so a hardware keyboard works and the phone keyboard stays closed.
- Keypad presses do not steal focus from the input.
- Text stays exactly as typed, including unfinished values such as `-` or `12,`. Accept comma and dot. Placeholder `0` is not a reading.
- A preset clears the readings.

**Clear and legend.** `Vymazať` needs an uninterrupted 2 s hold by pointer, `Enter` or `Space`; early release shows `Podržte 2 s pre vymazanie`. Keep the `Legenda` disclosure.

## Accessibility and motion

- Everything works by keyboard with a visible 3px accent focus ring.
- Native controls: `<button>`, `<a>`, `<input>`, radio groups for segmented controls.
- Icons are inline stroke SVG, `aria-hidden` next to text, labelled when alone.
- The only motion is the hold-to-clear fill. Anything else must be functional, brief and respect `prefers-reduced-motion`.

## Writing

Short, plain, factual labels. All user-facing text in Slovak, formal or impersonal; code, comments and docs in English.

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
| `Svetlý režim`, `Tmavý režim` | Theme toggle; names the theme it switches to (accessible label) |

`narrowArcWarning` also fires for a wide arc with two points almost together, so its text is: `Body sú nevhodne rozložené, výsledok môže byť nepresný.`

## Checking UI changes

`npm run typecheck`, `npm run test`, `npm run build`; both themes at 320, 375 and 1280px with no overflow or console errors; builds for `/` and `/cnc-toolbox/` work offline.
