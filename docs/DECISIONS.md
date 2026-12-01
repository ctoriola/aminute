# Decisions

Choices made while building, especially where the spec and the current official docs differ.
One line per decision, newest last.

- 2026-12-01 P0.1: `.nvmrc` pins Node 24 (current Active LTS). Root `engines` allows Node 22 or later.
- 2026-12-01 P0.2: Next.js 16.4 (current stable). `create-next-app` enables `cacheComponents` and `partialPrefetching` by default; kept as generated. Next 16 ships its own docs in `node_modules/next/dist/docs/`; consult them before writing Next code (see `apps/web/AGENTS.md`).
- 2026-12-01 P0.3: zod 4 in `@aminute/shared`. The package is source-only TypeScript (no build step) and is compiled by Next via `transpilePackages` and by WXT/Vite directly.
- 2026-12-01 P0.4: WXT 0.21 with the React template. Removed the template's sample content script and Firefox scripts (Chrome only in v1).
- 2026-12-01 P0.7: Vercel project live at https://aminute-web.vercel.app (Root Directory `apps/web`).
- 2026-12-01 Storage: recordings are stored in Backblaze B2 (S3-compatible API), not Supabase Storage, for the larger free allowance (10 GB vs 1 GB). Supabase still provides Auth and Postgres. Effects on the spec:
  - P1.6 becomes a CHECKPOINT: Charles creates a B2 account (EU Central region, closest to Nigeria), a private bucket, a bucket-scoped application key and CORS rules allowing PUT from `APP_URL` and `EXTENSION_ORIGINS`.
  - Access control moves from Storage policies to the API: the server only issues presigned URLs for keys under `{userId}/` after authenticating the user. Object keys keep the spec's layout `{userId}/{meetingId}/{track}-{segment}.webm`.
  - Uploads (P3.14, P7.3) use one presigned PUT per file instead of tus-js-client. Each file is under 8 MB for a 30-minute segment (50 MB for manual uploads), so file-level retry gives the same resumability; files already uploaded are skipped (P7.5). Adds `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` (server only) and drops `tus-js-client`.
  - Providers fetch audio through presigned GET URLs that expire after 1 hour (unchanged). Retention (P8.1) deletes objects with the S3 API.
  - The extension's `host_permissions` (P5.1) include the B2 S3 endpoint.
- 2026-12-01 Backend: Firebase replaces Supabase for sign-in and the database (Supabase free projects pause when inactive; Firebase Spark projects do not). Recordings stay on Backblaze B2. Effects on the spec:
  - Database: Cloud Firestore (Spark plan, location `europe-west2` London, matching Vercel `lhr1`). Collections: `profiles/{uid}`, `meetings/{meetingId}`, `meetings/{meetingId}/audioFiles/{track}-{segment}` (the document ID enforces the spec's unique (meeting, track, segment)), `transcripts/{meetingId}`, `meetingOutputs/{meetingId}`, `actionItems/{id}`, and server-only `authCodes/{id}`. Field names are camelCase; shapes are zod schemas in `packages/shared/src/firestore.ts`, which replace generated database types (P1.7).
  - Security: Firestore rules replace RLS. Signed-in users may read only documents whose `userId` is their own uid (profiles: document ID equals uid). All writes go through the API (firebase-admin on Vercel, the equivalent of the service role), where every body is validated with zod. Rules are tested against the Firestore emulator (`pnpm test:rules`).
  - No database triggers or Cloud Functions (they need the paid Blaze plan): the API creates the profile on first sign-in (was P1.4) and sets `updatedAt` on every write (was P1.5).
  - Sign-in keeps the spec's 6-digit email code, because Firebase has no built-in email code: the API stores a hashed code with a 10-minute expiry and 5 attempts, emails it with Resend, and on success returns a Firebase custom token; the dashboard and extension call `signInWithCustomToken`. Resend is therefore needed in Phase 2, not P3.13. The dashboard keeps a Firebase session cookie for server pages; API calls use `Authorization: Bearer <Firebase ID token>`.
  - The extension uses `firebase/auth/web-extension` (no remotely hosted code, allowed in Manifest V3).
  - The dashboard can watch meeting status with Firestore listeners; the 5-second polling and `sync` calls in the spec stay as the fallback that keeps the pipeline moving.
  - `advancing_until` lock (7.8) is claimed in a Firestore transaction.
- 2026-12-01 P1.1: Firebase project `aminute-3b3ca` linked in `.firebaserc`. Authentication enabled; Firestore database created in production mode (signed-out reads are denied).
- 2026-12-01 P2.2: Next.js 16 renamed `middleware.ts` to `proxy.ts`. The proxy only checks that the `__session` cookie exists (optimistic redirect); every API route verifies the user with firebase-admin.
- 2026-12-01 P2.3: Sign-in codes: 6 digits, HMAC-SHA256 with `AUTH_CODE_SECRET`, 10-minute expiry, 5 wrong attempts lock the code, at most 5 codes per email per hour and one per 30 seconds. Stored in `authCodes/{sha256(email)}`. Without a Resend key, and only when running against the emulators, codes go to the emulator-only `devOutbox` collection so local tests can read them.
- 2026-12-01 P2.4: Dashboard pages are client components: they read the user's own data from Firestore (live listeners, allowed by the rules) and write through the API with `Authorization: Bearer <ID token>`, the same as the extension. shadcn/ui 4 with the `base-nova` style (Base UI primitives: use the `render` prop instead of `asChild`).
- 2026-12-01 P2.7: Added `PATCH /api/profile` (zod-validated; also records `consentAck` and `freeModeNoticeAck` for P5.5) and `POST /api/profile/webhook-secret`. Outgoing webhook URLs must be https. A signing secret is generated the first time a URL is saved.
- 2026-12-01 P2.8: Privacy page contact uses `NEXT_PUBLIC_SUPPORT_EMAIL` when set.
- 2026-12-01 Vercel: `apps/web/package.json` pins Node `24.x` (firebase-admin 14 needs Node 22+). `pnpm-workspace.yaml` overrides `jwks-rsa>jose` to `^5.10.0`: jwks-rsa 4 is CommonJS and `require()`s jose 6, which is ESM-only, and Vercel's runtime refused that (`ERR_REQUIRE_ESM`), so every API route returned an empty 500. jose 5 has the same four functions jwks-rsa uses and a CommonJS build; checked against Google's live signing keys. Remove the override once jwks-rsa ships ESM or Vercel allows require(esm).
- 2026-12-01 Vercel functions run in `lhr1` (London), next to Firestore `europe-west2` (`apps/web/vercel.json`).
