# CNC Helper
- Stack: React + Vite + TypeScript + Vitest + `vite-plugin-pwa`, pure CSS with CSS variables, native SVG with pointer events.
- Scope: 100% offline-first static PWA with no backend; future online/auth modules plug in through `requiresAuth`.
- Commands: `npm run dev`, `npm run typecheck`, `npm run test`, `npm run build`, `npm run preview`.
- Docs, read only when the task needs them: `@docs/architecture.md` (structure, PWA, storage, math), `@docs/ui.md` (UI, tokens, glossary).

## Code
- Language: code, comments, commits and repo docs in English; all user-facing UI copy strictly in Slovak.
- Read before write: read the affected flow end to end before editing it.
- Reuse first: existing helpers and components, then native browser/TS APIs, and only then a new dependency.
- No speculative abstractions: build only what the current task needs.
- Never cut validation at trust boundaries: user input, URL, and `localStorage` (only through `src/shared/storage.ts`).
- Never cut error and data-loss handling.
- Never cut accessibility: keyboard, contrast, touch targets >= 44px, ARIA.
- Never cut targeted tests for logic with branching, loops, parsing, math/money or security.
- When Context7 is available, verify current library APIs there instead of guessing from memory.
- When Playwright is available, verify the running frontend, console errors and network requests.

## UI
- `@docs/ui.md` is the source of truth for UI: read it before any UI change. Use the blue accent only in the five places it lists.
- No Tailwind, UI frameworks or chart libraries.
- No purple gradients, gratuitous glow, glossy blobs, uneven spacing, hype copy, or emoji replacing icons or labels.
- No decorative illustrations over real data or controls.
- Before editing existing UI, list concrete issues with their locations; do not redesign working screens.
- Refine in this order: spacing -> colors -> icons -> copy -> typography -> layout -> details -> visuals -> motion.
- Check UI changes in both themes at 320x568, 375x667, 390x800 and 1440x900, as described in `@docs/ui.md`.

## Git, data and env
- Keep `.gitignore` covering `.env*`, keys, local DBs, `node_modules` and builds.
- Check `git status` and `git diff` before every commit and push; abort the push if secrets are tracked.
- Keep risky changes off `main`; push only after verification and when `origin` exists; never `--force` without approval.
- Without a remote or auth, commit locally and print the next command to run.
- Never run destructive DB/data operations (`DROP`, resets, bulk deletes) without explicit approval.
- Add new env vars to `.env.example` with empty or placeholder values only.

## Stop and handoff
- On a hard blocker (spec vs. code conflict, failing existing test, missing env/access), stop and report immediately.
- Never invent workarounds or mock away real failures.
- End every session with a block of max 10–15 lines: `Done`, `Files`, `Anchor changes` (`CLAUDE.md`/`docs`), `Verified`, `Skipped / Open risks`.
