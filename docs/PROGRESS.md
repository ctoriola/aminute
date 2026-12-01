# Progress

One entry per phase: what works, how to test it, and anything Charles must do.

## Phase 0: Repository foundation (2026-12-01)

What works
- pnpm workspace: `apps/web` (Next.js), `apps/extension` (WXT, React, MV3), `packages/shared` (`@aminute/shared`).
- `APP_NAME` lives in `packages/shared/src/constants.ts` and shows on the web home page and in the extension popup and manifest.
- Root scripts: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.

How to test
- `pnpm install` at the root.
- `pnpm --filter web dev`, open http://localhost:3000: the page shows "A Minute".
- `pnpm --filter extension dev` launches Chrome with the extension; the popup shows "A Minute".
  Or `pnpm --filter extension build` and load `apps/extension/.output/chrome-mv3` as an unpacked extension.
- `pnpm typecheck && pnpm test && pnpm build` all pass.

Charles must do
- P0.7 CHECKPOINT: import the GitHub repo into Vercel with Root Directory `apps/web` (Hobby plan is fine). Pick a function region close to the Supabase region (London, `lhr1`, if Supabase is in London).
