# CNC Helper

Offline-first CNC workshop PWA: React, Vite, TypeScript, vite-plugin-pwa, Vitest, plain CSS.

- Commands: `npm run dev`, `npm run build`, `npm test`, `npm run typecheck`.
- Architecture and math spec: @docs/architecture.md
- UI direction and Slovak glossary: @docs/ui.md

## Rules
- Read before write: inspect the affected code and reuse what exists.
- Native first: prefer browser, TypeScript and SVG APIs; add a dependency only when they fall short.
- Language: code, comments, commits and repo docs in English; all user-facing UI copy in Slovak.
- No AI-slop UI: no purple gradients, glow, blobs or emoji icons; high-contrast industrial look only.
- Validate input at trust boundaries: user entry, storage, URL, network.
- Access localStorage only through `src/shared/storage.ts`, with a validator and a fallback.
- Accessibility: full keyboard operation, visible focus, touch targets >= 44px.
- Write targeted tests for math, branching and parsing logic.

## Safety
- Check `git status` and the diff before every commit.
- Never commit secrets; add new env vars to `.env.example` with empty values.
- No destructive data/DB operations and no `--force` without explicit approval.
- Stop and escalate on hard blockers (contradictions, broken existing tests, missing config or access).
- Never mock away a failure or invent a workaround to get past a blocker.

## Handoff
- End every session with a compact block (max 10–15 lines) with exactly these fields:
- `Done`, `Files`, `Anchor changes`, `Verified`, `Skipped / Open risks`.
