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

- P0.7 done: https://aminute-web.vercel.app shows the start page.

Charles must do next
- Deploy the Firestore rules and indexes from your computer (see Phase 1 below).
- P1.6 CHECKPOINT (new, see DECISIONS.md): create the Backblaze B2 bucket and key.

## Phase 1: Firebase (in progress)

What works
- P1.1: Firebase project `aminute-3b3ca` linked (`.firebaserc`).
- P1.2: Firestore data model as zod schemas in `packages/shared/src/firestore.ts`; AI output contract in `schemas.ts`.
- P1.3: Firestore rules (`firebase/firestore.rules`) and indexes; 7 emulator tests.

How to test
- `pnpm test:rules` (needs Java 11+).

Charles must do
- Deploy the rules and indexes once, from the repo root on your computer:
  `npm i -g firebase-tools`, `firebase login`, `pnpm install`, `pnpm --filter @aminute/firebase deploy:rules`.
- Add the Firebase web config and service account values to Vercel (names in `apps/web/.env.example`).
- P1.6 CHECKPOINT: Backblaze B2 bucket and key.
