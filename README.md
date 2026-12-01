# Jyotrix — The Complete Astrology Ecosystem

Vedic astrology (Kundali, Panchang, matching) for users and professional Pandits, in Hindi and English.

| Folder | What | License |
|---|---|---|
| `engine/` | jyotrix-engine: FastAPI + Swiss Ephemeris, numbers only | AGPL-3.0 |
| `web/` | jyotrix-web: Next.js 16 app, Prisma/PostgreSQL | proprietary |
| `rules-data/` | jyotrix-rules: bilingual interpretation YAML (from M2) | proprietary |
| `docs/` | [SPEC.md](docs/SPEC.md), theme mockup | — |

## Prerequisites (Windows, no Docker)
- Node.js 22+, Python 3 (any, for the download script), [uv](https://docs.astral.sh/uv/) (installs Python 3.11 for the engine)
- PostgreSQL 17 binaries (`initdb`, `pg_ctl`, `createdb`). No system service or superuser password needed.

## Local DB without Docker
Jyotrix runs its own PostgreSQL cluster in a folder, on port 5435, owned by role `jyotrix`. The system Postgres service is not touched.

One-time setup (PowerShell; generate a strong alphanumeric password, keep it out of chat/logs):
```powershell
$bin = "C:\Program Files\PostgreSQL\17\bin"      # PG 18 on this machine lacks share/, use 17
$pwfile = [IO.Path]::GetTempFileName()          # write the password into $pwfile
& "$bin\initdb.exe" -D H:/PROJECTS/pgdata-jyotrix -U jyotrix "--pwfile=$pwfile" -E UTF8 --auth=scram-sha-256
Remove-Item $pwfile
& "$bin\pg_ctl.exe" -D H:/PROJECTS/pgdata-jyotrix -o "-p 5435" -l H:/PROJECTS/pgdata-jyotrix/log.txt start
$env:PGPASSWORD = "<password>"; & "$bin\createdb.exe" -h localhost -p 5435 -U jyotrix jyotrix; Remove-Item Env:PGPASSWORD
```
Then `copy .env.example .env` and set the password in `DATABASE_URL`, plus `PGDATA_DIR` / `PG_BIN`.

Daily use: `npm run db:start`, `npm run db:stop`, `npm run db:status` (data dir from `PGDATA_DIR`, port from `DATABASE_URL`, binaries from `PG_BIN`). The cluster does not auto-start after reboot. Logs: `<PGDATA_DIR>/log.txt`.

## Setup
1. Local DB as above.
2. `npm run setup` — downloads the pinned Swiss Ephemeris files (SHA-256 verified), installs engine + web dependencies.
3. `cd web && npx prisma migrate dev` — applies migrations. (In PowerShell, `npm run x -- --flag` drops the `--`; run Prisma directly when passing flags.)
4. `npm run dev` — engine on http://localhost:8000 (health: `/v1/health`), web on http://localhost:3000.

GeoNames import (M2) and first-admin seed (M5) arrive in later milestones.

## Tests
- `npm test` — engine: ruff, mypy, pytest · web: eslint, prettier, prisma validate, tsc, vitest
- `npm run test:e2e` — Playwright on mobile (Pixel 7) and desktop (1440×900). First time: `cd web && npx playwright install chromium`

## Ephemeris
Swiss Ephemeris `.se1` files (1200–2400 CE) are pinned to a commit of `aloistr/swisseph` with SHA-256 checksums in `engine/app/ephe_manifest.py`. `/v1/health` returns 503 if any file is missing or altered. The engine never uses the Moshier fallback.
