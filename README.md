# Jyotrix — The Complete Astrology Ecosystem

Vedic astrology for users and professional Pandits, in Hindi and English: Kundali (birth charts), Panchang, marriage matching, a Pandit workspace with client records and PDF reports, and an admin panel.

| Folder | What | License |
|---|---|---|
| `engine/` | jyotrix-engine: FastAPI + Swiss Ephemeris. Returns numbers only | AGPL-3.0 |
| `web/` | jyotrix-web: Next.js 16 app, Prisma + PostgreSQL, Better Auth | proprietary |
| `rules-data/` | jyotrix-rules: bilingual interpretation text (YAML, draft) | proprietary |
| `geo/` | GeoNames import (places + time zones) | — |
| `docs/` | [SPEC.md](docs/SPEC.md) (amendments table first), [GOLDEN_DATA.md](docs/GOLDEN_DATA.md), [ASTRO_VERIFY.md](docs/ASTRO_VERIFY.md) | — |

The web app talks to the engine over HTTP only (AGPL boundary). Interpretation text never lives in the engine.

## What is in it

- **Kundali:** North and South Indian charts (D1, D9), planet table, Vimshottari dasha, Manglik check, explanations, version history, unknown/approximate birth times, historical time zones.
- **Panchang:** Tithi, Nakshatra, Yoga, Karana (with end times), Vara, sun/moon rise and set, Rahu Kaal, Yamaganda, Gulika, Abhijit, for any place and date.
- **Matching:** Ashtakoota (36 points, raw and adjusted) and Dashakoota (10 porutham), Manglik for both, cancellations with per-rule toggles.
- **Jyotrix Pro (Pandits):** clients with private notes, a three-panel chart workspace with full-precision tables, a config switcher (every setting is stored as its own chart snapshot), PDF reports in English and Hindi with the Pandit's name and logo.
- **Admin:** stats, user search, invite/promote Pandits, disable/enable accounts.

Astrology rules and text that still need a JHora or Pandit check are listed in [docs/ASTRO_VERIFY.md](docs/ASTRO_VERIFY.md). The app labels them as drafts.

## Prerequisites (Windows, no Docker)

- Node.js 22+, Python 3 (for the download/import scripts), [uv](https://docs.astral.sh/uv/) (installs Python 3.11 for the engine)
- PostgreSQL 17 binaries (`initdb`, `pg_ctl`, `createdb`). No system service or superuser password needed.

## Local database

Jyotrix runs its own PostgreSQL cluster in a folder, on port 5435, owned by role `jyotrix`. The system Postgres service is not touched.

One-time setup (PowerShell; generate a strong alphanumeric password and keep it out of chat and logs):

```powershell
$bin = "C:\Program Files\PostgreSQL\17\bin"
$pwfile = [IO.Path]::GetTempFileName()          # write the password into $pwfile
& "$bin\initdb.exe" -D H:/PROJECTS/pgdata-jyotrix -U jyotrix "--pwfile=$pwfile" -E UTF8 --auth=scram-sha-256
Remove-Item $pwfile
& "$bin\pg_ctl.exe" -D H:/PROJECTS/pgdata-jyotrix -o "-p 5435" -l H:/PROJECTS/pgdata-jyotrix/log.txt start
$env:PGPASSWORD = "<password>"; & "$bin\createdb.exe" -h localhost -p 5435 -U jyotrix jyotrix; Remove-Item Env:PGPASSWORD
```

Daily use: `npm run db:start`, `npm run db:stop`, `npm run db:status`. The cluster does not start after a reboot on its own. Logs: `<PGDATA_DIR>/log.txt`.

## Setup

1. `copy .env.example .env` and fill it in (see [Environment](#environment)). At least `DATABASE_URL`, `PGDATA_DIR`, `PG_BIN`, `BETTER_AUTH_SECRET`.
2. `npm run setup`: downloads the pinned Swiss Ephemeris files (SHA-256 checked) and installs engine and web dependencies.
3. `npm run db:start`, then `cd web && npx prisma migrate deploy` (or `migrate dev` while developing). In PowerShell, `npm run x -- --flag` drops the `--`, so run Prisma directly when passing flags.
4. `npm run geo:import`: downloads GeoNames (about 26 MB into `geo/data/`, gitignored) and upserts about 723k places. Safe to re-run; it never deletes places.
5. Mailpit (dev email): download `mailpit-windows-amd64.zip` from https://github.com/axllent/mailpit/releases, check its SHA-256 against the release page, and extract `mailpit.exe` into `.tools/mailpit/`.
6. Chromium for PDF reports and e2e tests: `cd web && npx playwright install chromium`.
7. `npm run dev`: engine http://localhost:8000 (health at `/v1/health`), web http://localhost:3000, Mailpit http://localhost:8025 (verification, reset and invitation emails land here).

### First admin

Sign up normally and confirm the email, then:

```powershell
cd web
node --env-file=../.env scripts/set-role.mjs you@example.com ADMIN
```

From then on, Pandits are added in the app under **Admin → Users and Pandits**. A new email gets an account and an invitation link (valid 1 hour, resendable). An existing account is promoted.

## Environment

All settings live in one `.env` at the repo root (web, Prisma and engine read it). Never commit it.

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection (local cluster on :5435) |
| `PGDATA_DIR`, `PG_BIN` | Local cluster folder and PostgreSQL 17 binaries (`npm run db:*`) |
| `ENGINE_URL` | Engine base URL for the web app (default `http://localhost:8000`) |
| `NEXT_PUBLIC_ENGINE_SOURCE_URL` | AGPL source link in the footer |
| `BETTER_AUTH_SECRET` | 32 random bytes, base64. Also signs the short-lived PDF report links |
| `BETTER_AUTH_URL` | Public base URL, used in email links |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Outgoing email (defaults point at Mailpit) |
| `STORAGE_DRIVER` | `postgres` (default) or `s3`, for Pandit logos |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Only for `STORAGE_DRIVER=s3` (AWS S3, Cloudflare R2 with region `auto`, MinIO). Path-style URLs |
| `INTERNAL_BASE_URL` | Base URL headless Chromium uses to open the report page (default: the request's origin) |
| `JYOTRIX_EPHE_PATH` | Optional engine override for the ephemeris folder |

## Tests

| Command | What |
|---|---|
| `npm test` | Engine: ruff, mypy, pytest (incl. golden harnesses) · Web: eslint, prettier, prisma validate, tsc, vitest |
| `npm run test:e2e` | Playwright on mobile (Pixel 7) and desktop (1440×900) against a production build, including an axe accessibility audit (WCAG 2.1 A/AA) of every main page in every role and all 8 themes. Needs the database, engine and Mailpit running. It deletes earlier `e2e-*@jyotrix.test` accounts and resets rate-limit counters in the local database. |
| `cd web && npm run lighthouse` | Lighthouse (mobile) on public pages, median of 3 runs. Start a production server first: `npm run build && npm run start` |

Golden tests compare the engine with Jagannatha Hora. They are skipped until cases are added; see [docs/GOLDEN_DATA.md](docs/GOLDEN_DATA.md).

## Production notes

- **Hosting is not set up yet** (spec §1: decided later). Locally `npm run start` serves the build; it warns because the build uses `output: "standalone"`. A hosted standalone server (`node .next/standalone/server.js`) also needs `.next/static`, `public/` and `rules-data/` copied next to it (the app reads `../rules-data` from its working directory).
- **PDF reports** need Chromium on the server (`npx playwright install chromium`). Generation goes through `renderPdf()` in `web/lib/pdf.ts`, the place to swap in a queue worker later.
- **Uploaded logos** are stored through `web/lib/storage` (Postgres or S3-compatible). SVGs are sanitized on upload and served with a restrictive Content-Security-Policy.
- **`docker-compose.yml`** and the Dockerfiles are kept for future hosting; local development does not use Docker.

## Ephemeris

Swiss Ephemeris `.se1` files (1200–2400 CE) are pinned to a commit of `aloistr/swisseph` with SHA-256 checksums in `engine/app/ephe_manifest.py`. `/v1/health` returns 503 if any file is missing or altered. The engine never uses the Moshier fallback.
