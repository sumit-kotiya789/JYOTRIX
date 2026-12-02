# Jyotrix

Spec: [docs/SPEC.md](docs/SPEC.md). **Amendments table at its top overrides the original sections.**

## Working rules
- Milestones M0–M5. After each: run `npm test` (+ `npm run test:e2e`), summarize, list open issues and `TODO(astro-verify)` items, then STOP for owner review.
- Git: commit once per milestone **only after owner approval**, then push to `origin main`. Never force-push. Never commit `.env`, `*.se1`, or GeoNames dumps.
- Never invent astrology data or expected test values. Uncertain classical rule → `TODO(astro-verify)`.
- Engine (`engine/`, AGPL-3.0) returns numbers only; interpretation text lives in `rules-data/`. Web talks to engine over HTTP only.
- Local dev is native (no Docker): own PostgreSQL 17 cluster on :5435 (`npm run db:start`), engine via `uv` (Python 3.11), web via npm.
- Never print `.env` contents or the DB password; mask when inspecting.

## Commands (repo root)
- `npm run dev` — engine :8000 + web :3000
- `npm test` — engine ruff/mypy/pytest + web eslint/prettier/prisma validate/tsc/vitest
- `npm run test:e2e` — Playwright, mobile + desktop
- `npm run db:start` / `db:stop` / `db:status` — local Postgres cluster
- `npm run geo:import` — GeoNames places; `npm run mail` — Mailpit (also started by `npm run dev`)
- `cd web && npx prisma migrate dev --name <x>` — new migration (PowerShell npm drops `--` args)
- `cd web && node --env-file=../.env scripts/set-role.mjs <email> ADMIN` — first admin (Pandits are then invited in /admin)
- `cd web && npm run lighthouse` — Lighthouse on public pages (start a production server first)
- After engine API changes: `cd engine && uv run python scripts/export_openapi.py`, then `cd web && npm run gen:engine`

## Next.js 16.4 notes
Cache Components + Partial Prerendering are on. Read `web/node_modules/next/dist/docs/` before using unfamiliar APIs. Locale comes from `next/root-params`; dynamic data (cookies, fetch) must sit inside `<Suspense>`. Theme is applied by an inline head script from cookies so pages stay static. Client hooks reading the URL (`usePathname`) must sit in a small `<Suspense>` leaf or the build fails on dynamic routes. `<Activity>` keeps earlier routes mounted but hidden: scope e2e locators to visible elements. Run e2e against `npm run build && npm run start` (dev compiles too slowly). Run vitest from PowerShell (Git Bash's `/h/` path loads vitest twice).
