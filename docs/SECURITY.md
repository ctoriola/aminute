# Security

Checklist ticked off in Phase 8 (P8.6). Items are filled in as each part is built.

## Rules that apply from day one
- Never commit secrets. Secrets live in `.env.local` files (gitignored) and Vercel environment variables. Only `.env.example` files, with names and no values, are committed.
- Never log transcript text, audio URLs or access tokens. Log meeting IDs, steps and error codes only.
- The Firebase Admin service account is used only in server code (`apps/web/src/lib/firebase/admin.ts`, guarded by `server-only`).
- The extension holds public values only (`VITE_*`). Never put a secret in the extension.

## Checklist (P8.6)
- [ ] Firebase Admin credentials server-only (`admin.ts` imports `server-only`; not importable from client components).
- [ ] Firestore rules: users read only their own documents and write nothing directly; `authCodes` unreadable; tested in the emulator with two users (user A cannot read user B's meeting or audioFiles).
- [ ] Sign-in codes stored hashed, expire after 10 minutes, at most 5 attempts, and sending is rate-limited per email.
- [ ] Storage (Backblaze B2): bucket private; application key scoped to the one bucket; the API issues presigned URLs only for keys under the caller's `{userId}/`; tested with two users.
- [ ] B2 keys only in Vercel env vars and `.env.local`, never in the extension.
- [ ] Webhook secret (`ASSEMBLYAI_WEBHOOK_SECRET`) checked in constant time.
- [ ] Internal secret (`INTERNAL_SECRET`) and cron secret (`CRON_SECRET`) checked in constant time.
- [ ] CORS restricted to `EXTENSION_ORIGINS`.
- [ ] Presigned GET URLs expire after 1 hour; presigned PUT URLs after 15 minutes.
- [ ] No secrets in the extension bundle (`git grep` and a search of `.output`).
- [ ] Outgoing webhooks signed with HMAC-SHA256.

## How to test the Firestore rules (filled in at P1.3)
