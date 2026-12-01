# Security

Checklist ticked off in Phase 8 (P8.6). Items are filled in as each part is built.

## Rules that apply from day one
- Never commit secrets. Secrets live in `.env.local` files (gitignored) and Vercel environment variables. Only `.env.example` files, with names and no values, are committed.
- Never log transcript text, audio URLs or access tokens. Log meeting IDs, steps and error codes only.
- The Supabase service role key is used only in server code (`apps/web/src/lib/supabase/admin.ts`, guarded by `server-only`).
- The extension holds public values only (`VITE_*`). Never put a secret in the extension.

## Checklist (P8.6)
- [ ] Service role key server-only (`admin.ts` imports `server-only`; not importable from client components).
- [ ] RLS enabled on every table; own-rows policies tested with two users (user A cannot read user B's meeting or audio_files).
- [ ] Storage (Backblaze B2): bucket private; application key scoped to the one bucket; the API issues presigned URLs only for keys under the caller's `{userId}/`; tested with two users.
- [ ] B2 keys only in Vercel env vars and `.env.local`, never in the extension.
- [ ] Webhook secret (`ASSEMBLYAI_WEBHOOK_SECRET`) checked in constant time.
- [ ] Internal secret (`INTERNAL_SECRET`) and cron secret (`CRON_SECRET`) checked in constant time.
- [ ] CORS restricted to `EXTENSION_ORIGINS`.
- [ ] Presigned GET URLs expire after 1 hour; presigned PUT URLs after 15 minutes.
- [ ] No secrets in the extension bundle (`git grep` and a search of `.output`).
- [ ] Outgoing webhooks signed with HMAC-SHA256.

## How to test RLS (filled in at P1.3)
