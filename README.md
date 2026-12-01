# A Minute

A Chrome extension and Vercel web app that records online and in-person meetings, then produces meeting minutes, highlights and action points. Runs free (Free mode: Groq Whisper and Google Gemini) or at best quality (Pro mode: AssemblyAI and Claude). Sign-in and database: Firebase. Recordings: Backblaze B2.

## Layout

- `apps/web`: Next.js dashboard and API (deployed to Vercel, Root Directory `apps/web`).
- `apps/extension`: Chrome extension (WXT, React, Manifest V3).
- `packages/shared`: zod schemas, types and constants (`@aminute/shared`).
- `docs/`: `PROGRESS.md`, `DECISIONS.md`, `SECURITY.md`.

## Commands

```bash
pnpm install
pnpm dev:web          # http://localhost:3000
pnpm dev:extension    # launches Chrome with the extension
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

Secrets go in `.env.local` files (see each app's `.env.example`) and Vercel environment variables, never in commits.
