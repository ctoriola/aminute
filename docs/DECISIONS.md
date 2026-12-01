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
