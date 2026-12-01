# Decisions

Choices made while building, especially where the spec and the current official docs differ.
One line per decision, newest last.

- 2026-12-01 P0.1: `.nvmrc` pins Node 24 (current Active LTS). Root `engines` allows Node 22 or later.
- 2026-12-01 P0.2: Next.js 16.4 (current stable). `create-next-app` enables `cacheComponents` and `partialPrefetching` by default; kept as generated. Next 16 ships its own docs in `node_modules/next/dist/docs/`; consult them before writing Next code (see `apps/web/AGENTS.md`).
- 2026-12-01 P0.3: zod 4 in `@aminute/shared`. The package is source-only TypeScript (no build step) and is compiled by Next via `transpilePackages` and by WXT/Vite directly.
- 2026-12-01 P0.4: WXT 0.21 with the React template. Removed the template's sample content script and Firefox scripts (Chrome only in v1).
