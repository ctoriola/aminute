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

## Phase 1: Firebase (P1.6 B2 bucket still to do)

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

## Phase 2: Web app shell and auth (2026-12-01)

What works
- Sign-in with a 6-digit email code (`/login`), Firebase custom tokens, httpOnly `__session` cookie for the dashboard, Bearer ID tokens for API calls.
- `proxy.ts` sends signed-out visitors from /meetings, /upload and /settings to /login.
- App shell with Meetings, Upload, Settings and Sign out; phone menu below 640 px.
- Settings: name, organisation, email summaries, audio retention (3/7/30 days), custom vocabulary, outgoing webhook URL with generated secret, processing mode panel and Free mode note.
- Public `/privacy` page.
- API: `/api/auth/send-code`, `/api/auth/verify-code`, `/api/auth/session`, `/api/auth/signout`, `/api/me`, `/api/config`, `PATCH /api/profile`, `/api/profile/webhook-secret`. CORS only for `EXTENSION_ORIGINS`.
- The admin module fails the build if a client component imports it (checked).

How to test locally (no real accounts needed)
- Terminal 1: `pnpm dev:emulators` (needs Java 11+).
- Terminal 2, in `apps/web`: `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-aminute pnpm dev`
- Sign in at http://localhost:3000/login; the code is in the emulator's `devOutbox` collection (Emulator UI or REST).
- Checked in this session: 16 API checks (codes, lockout, single use, Bearer and cookie auth, CORS allowed/denied, /api/config) and browser runs of login, navigation, sign-out, settings save and reload at phone width.

Charles must do (for sign-in to work on https://aminute-web.vercel.app)
- Vercel environment variables: the 4 `NEXT_PUBLIC_FIREBASE_*` values, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `AUTH_CODE_SECRET` (random 32+ characters), `RESEND_API_KEY`, `EMAIL_FROM`, `APP_URL`. Then redeploy.
- Deploy Firestore rules and indexes (Phase 1 above).

## Phase 3: Processing pipeline (in progress)

Done
- P3.13 minutes email, P3.14 upload page (direct upload to B2), early P4.1 meetings list and meeting page.
- P3.1 schemas (in `packages/shared`), P3.2 provider interfaces, P3.3 Groq Whisper, P3.4 Gemini transcription, P3.5 router, P3.6 Whisper clean-up, P3.7 merge, P3.8 formatTranscript, P3.9 summary prompt and Gemini summary, P3.10 fixture transcripts, P3.11 advance() with lock and self-continuation, P3.12 process and sync routes, P3.15 retry route, P3.16 outgoing webhook.
- B2 storage module (presigned links) ready for when the bucket exists.

How to test
- `pnpm --filter web test` (40 unit tests) and `pnpm --filter web test:emulator` (6 pipeline tests against the Firestore emulator).
- With a Gemini key on your computer: `GEMINI_API_KEY=... pnpm --filter web test:summary --provider gemini 02-pidgin-business-meeting`, then compare with `fixtures/transcripts/*.expected.md`.

Not yet verified with live providers
- Real Groq and Gemini calls (keys are only on Vercel). First live run: P3.14 upload on https://aminute-web.vercel.app once the B2 bucket exists.

Charles must do
- Vercel: `INTERNAL_SECRET` (random 32+ characters) so long meetings can continue in a fresh function run.
- P3.13 CHECKPOINT: Resend details (key and sender) for the minutes email.

First live test
- Upload `fixtures/audio/shop-meeting-synthetic.mp3` at https://aminute-web.vercel.app/upload and compare the minutes with `fixtures/audio/README.md`.

## Phase 4: Meeting review UI (2026-12-01)

What works
- Meetings list (title, date, duration, mode icon, Free/Pro, status, newest first, empty state).
- Meeting page: editable title, details, actions menu (Download Word, Download PDF, Email minutes, Regenerate, Delete), live status, failed state with Retry.
- Speakers panel: Me prefilled with your name, other labels with the AI's suggestions; save, then optionally regenerate the minutes with the names.
- Tabs: Summary (summary, highlights, points to check), Minutes (topics, decisions, open questions, next meeting), Action points (done, inline edit, add, delete), Transcript (coloured labels, search with highlights).
- Edit mode across Summary and Minutes, Save, Reset to AI version; plain-text Copy minutes and Copy action points.
- Dashboard recording (`/record`) and Word export (added at the user's request).

How to test
- `pnpm --filter web test` (60), `pnpm --filter web test:emulator` (14).
- Checked in a browser against the emulators: 21 checks covering every item above; Word and PDF downloads verified by reading their text.

Not done
- P4.15 Reprocess in Pro: needs Pro mode (P3.18).

## Phases 5 to 7: Chrome extension (2026-12-01)

What works
- P5: manifest and permissions, fixed dev ID `kjfmcpehbfpifhgkkkjdfefgphapmoce`, Firebase sign-in with the 6-digit code (session survives closing the popup and restarting Chrome), first-run notices, microphone permission page, main screen (Online this tab / In person, title from the tab, Pro switch when available, Start, latest 5 meetings).
- P6: one offscreen document; tab capture with playback so the call stays audible; mic with echo cancellation; separate tab and mic tracks; 30-minute segments; chunks in IndexedDB every 5 seconds; state survives the popup closing; REC / II badge; pause and resume; levels every 500 ms; auto-stop when the meeting tab closes or at 3 hours; tracks stopped on Stop; platform from the host name; headphones tip.
- P7: meeting created on Stop, files joined per track and segment, direct upload to B2 with progress, processing started; failed uploads wait and retry every 5 minutes, when back online and when Chrome starts (badge shows how many wait); Retry now and Download audio in the popup; ID token refreshed before each call; "Processing" with Open in dashboard and sync every 30 seconds.

How to test
- Install: unzip `a-minute-extension-dev.zip`, open chrome://extensions, turn on Developer mode, Load unpacked, choose the `a-minute-extension` folder.
- Build yourself: `pnpm --filter extension build` (points at https://aminute-web.vercel.app); load `apps/extension/.output/chrome-mv3`.
- Checked here in Chromium with a fake microphone (against the emulators): stable ID, sign-in, notices, session after reopening, online blocked on non-meeting pages, in-person recording with REC/II badge, pause excluded from the audio, stop, meeting created, upload reached storage, waiting-upload list and badge, audio download.

Not yet verified
- Online (tab) capture on a real Google Meet, Zoom or Teams call: needs a real Chrome with a meeting.
