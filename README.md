# CNC Toolbox

Offline-first PWA with small tools for a CNC workshop. The first module, `Vycentrovanie dielu`, turns dial indicator readings around a bore or boss into the spindle shift to its center. There is no backend: everything runs in the browser and measurements stay on the device. The UI is in Slovak.

More detail: [architecture and math](docs/architecture.md), [UI rules and glossary](docs/ui.md).

## Development

Needs Node.js 22.12 or newer.

| Command | What it does |
|---|---|
| `npm ci` | Install the exact dependencies |
| `npm run dev` | Dev server, without the service worker |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests |
| `npm run build` | Typecheck and production build into `dist/` |
| `npm run preview` | Serve `dist/`; use this to test offline behavior |

**Windows:** start Vitest from a path with an uppercase drive letter (`C:\...`). From `c:\...`, which some editor terminals use, every test file fails with `Cannot read properties of undefined (reading 'config')`.

### Building for a subfolder

`VITE_BASE_PATH` sets the folder the app is served from. Empty means the domain root. Build and preview need the same value:

```powershell
# PowerShell
$env:VITE_BASE_PATH = '/cnc-toolbox/'; npm run build; npm run preview
Remove-Item Env:VITE_BASE_PATH
```

```bash
# bash; leave out the leading slash, because Git Bash on Windows would rewrite it
VITE_BASE_PATH=cnc-toolbox npm run build && VITE_BASE_PATH=cnc-toolbox npm run preview
```

## Deployment to GitHub Pages

Every push to `main` runs [deploy-pages.yml](.github/workflows/deploy-pages.yml): typecheck, tests, build, deploy. The base path comes from the repository name, so nothing needs configuring in the code.

First-time setup:

1. Create the repository on GitHub. On GitHub Free it must be public, because Pages for private repositories needs a paid plan. The published site is normally public either way.
2. Push `main`.
3. Open **Settings -> Pages** and set **Source** to **GitHub Actions**.
4. The run started by step 2 fails at `configure-pages` if Pages was not enabled yet. Open **Actions -> Deploy to GitHub Pages** and re-run it.

The app is then at `https://<owner>.github.io/<repository>/`. An update shows up the second time the app is opened after a deploy: the first opening downloads it in the background.

With a custom domain the app is served from the root, so change the `Set base path` step to `/`.

## Shop-floor verification checklist

Do this once after the first deploy, and again after changes to the dial, the inputs or the math.

**Install and offline**

- [ ] iPhone: open the HTTPS address in Safari, then Share -> Add to Home Screen. Android: Chrome menu -> Install app.
- [ ] Start the app from its icon once online, then turn on airplane mode, close it and start it again. It opens and the readings are still there.

**Touch, ideally with work gloves**

- [ ] Hold `Vymazať` for 2 s: the readings clear. Release early or slide off: nothing is cleared and a hint appears. No text selection or system menu pops up.
- [ ] Tap `±` while typing a reading: the sign flips and the keypad stays open.
- [ ] Drag a point around the dial: the page does not scroll and the point follows the finger, also when two points overlap.
- [ ] `Rozstupová kružnica`: drag hole 1. The page does not scroll and `Začiatočný uhol` changes in 5° steps. With `Oblúk`, drag the last hole: `Rozsah oblúka` changes. A tap changes no angle, and a swipe beside the holes scrolls the page.
- [ ] Mark a hole as `hotová` and try to drag: nothing turns, the mark stays and a hint appears under the dial.

**Phone keypad, on a real phone (iPhone and Android), in both modules**

- [ ] Open a module: the keypad is hidden and no field has a blue outline. It opens only when you tap a field, not for the dial, the mode switch or `Hotová`.
- [ ] With the keypad open, the system keyboard never appears, and the tapped field stays visible above the keypad.
- [ ] Tap outside the fields and the keypad: it closes. On iOS, check this on empty space too. Swiping the page or dragging the dial leaves it open.
- [ ] `Skryť klávesnicu` closes it. On the last field (`Stred Y0`, or the last point of the X or Y column) the next button reads `Hotovo` and closes it.

**Shift sign, on the machine**

Use a part whose center you already know, and a safe Z height.

- [ ] `Diera`: move the spindle off the center by a known amount, such as X +0.050 mm. Measure and enter the readings. The app must show about X -0.050, Y 0.000.
- [ ] `Čap`: repeat on a boss with the same offset. The app must again show about X -0.050, Y 0.000.
- [ ] Apply the shift and measure again: the readings are now nearly equal all the way around.

If a sign comes out reversed, first check that your indicator counts **up** when the plunger is pressed in. Do not use the result for production until this test passes.
