# Jyotrix — Product & Engineering Spec

> **Amendments (approved 2026-12-01) override the original sections below.**

## Amendments

| # | Topic | Decision |
|---|-------|----------|
| A1 | Auth | **Better Auth** replaces Auth.js/NextAuth (Auth.js is maintenance-only). Email+password, email verification, password reset, built-in rate limiting, database sessions (instant revoke), Prisma adapter, argon2 via custom hasher (`@node-rs/argon2`). |
| A2 | Birth time offset | `BirthRecord.utcOffsetSeconds` (not minutes). Historical offsets carry seconds (e.g. Madras +05:21:10). |
| A3 | Presets | `preset` enum = `PARASHARI` \| `KP` \| `CUSTOM`. Bhava Chalit (Sripati) driven by config flag `bhava_chalit`; PARASHARI turns it on, CUSTOM may. |
| A4 | Hindi name | **ज्योत्रिक्स** (त, from ज्योतिष). Configurable in i18n messages. |
| A5 | Home grid | Jyotrix API = "Coming soon". Jyotrix Pro visible to USER as "For astrologers — by invitation" (not clickable); active for PANDIT/ADMIN. |
| A6 | Light mode | Claude derives 4 light palettes; automated test asserts WCAG AA for all 8 palettes. |
| A7 | Python | `uv` pins **Python 3.11** for the engine: official pyswisseph 2.10.3.2 has no Python 3.12 Windows wheel (owner chose 3.11 over a fork or C++ Build Tools). Revisit before 3.11 EOL (Oct 2027). |
| A8 | Git | Remote `https://github.com/sumit-kotiya789/JYOTRIX.git`. One commit per milestone **after owner approval**, then push to `main`. Never force-push. Never commit `.env`, ephemeris `.se1` files, or GeoNames dumps. |
| A9 | Golden data | Each golden JSON carries a `config` block (exact JHora settings). Dasha year length is an engine config parameter. Owner sends exact JHora settings before M1. |
| A10 | KP ayanamsha | `SE_SIDM_KRISHNAMURTI` (old KP). |
| A11 | Ephemeris range | Swiss Ephemeris `sepl`/`semo` `_12` + `_18` files (1200–2400 CE), pinned by commit + SHA-256. Every calculation checks `retflag & FLG_SWIEPH` (no silent Moshier fallback). |
| A12 | Placidus failure | Fallback Porphyry + `warnings[]` in response. |
| A13 | Historical India time | tzdb suggests offset; user/Pandit may override manually (`offsetSource: TZDB \| MANUAL`); warning on Indian births before 1956 (tzdb lacks Bombay/Calcutta local time). |
| A14 | Interpretation text | Claude drafts all text (en + hi), every entry `source: unverified`, `status: draft`. Astrologer review before launch. |
| A15 | "Works offline" | Place search uses our own DB, no external geocoding API. Not a browser-offline/PWA requirement. |
| A16 | Licences | `rules-data/` proprietary. Engine source URL placeholder until public repo `jyotrix-engine` exists (AGPL §13 source link in app footer). |
| A17 | Local runtime | **No Docker for local dev.** Native: PostgreSQL 17 Windows service, engine via `uv`, web via `npm`, Mailpit as single binary (from M2). `docker-compose.yml` + Dockerfiles kept for future hosting, not used daily. |
| A17a | Local DB | Project-owned PostgreSQL 17 cluster at `H:/PROJECTS/pgdata-jyotrix`, port 5435, role `jyotrix` (scram-sha-256, random 24-char alphanumeric password in `.env` only). Managed by `npm run db:start` / `db:stop` / `db:status`. PG 18 install lacks `share/`, so PG 17 binaries are used. System Postgres service untouched. |
| A18 | Health endpoint | `/v1/health` is `GET` (no input); calculation endpoints stay `POST`. |
| A19 | Calc config (M1) | Every request carries `config`: `preset` (default PARASHARI; fills unspecified fields, explicit fields win), `ayanamsha` (default `LAHIRI` = SE_SIDM_LAHIRI; also `LAHIRI_1940`, `LAHIRI_VP285`, `LAHIRI_ICRC`, `KP`, `KP_VP291`, `RAMAN`, `TRUE_CHITRAPAKSHA`, `YUKTESHWAR`, `FAGAN_BRADLEY`), `house_system`, `node_type` (default MEAN), `bhava_chalit`, `dasha_year_days` (365.25 default, 365.2425, 360), `sunrise` (default UPPER_LIMB_REFRACTION; used from M3). Response echoes the resolved config for storage in `Chart.config`. |
| A20 | Engine threading | pyswisseph state is per thread; each worker thread sets the ephe path on first use, and calculations hold a lock. Without this, worker threads silently computed with Moshier (caught by the FLG_SWIEPH guard). |
| A21 | Golden data | Format and JHora copy steps in [GOLDEN_DATA.md](GOLDEN_DATA.md). |
| A22 | Places (M2) | GeoNames `cities1000` (worldwide) + populated places (class P) from `IN.zip`, about 723k places. Hindi name: GeoNames `hi` alternate name (India file) preferred, else a Devanagari alternate name. Trigram-indexed prefix search, biggest places first. Import: `npm run geo:import` (idempotent upsert, never deletes). |
| A23 | Auth rules (M2) | Email verified before first sign-in; passwords 10–128 chars (argon2); sessions 30 days, refreshed daily; reset links 1 h, sessions revoked on reset. Rate limits: per IP sign-in 10/15 min, sign-up 10/h, reset request 5/15 min; per email 5 sign-in attempts/15 min, cleared by a successful sign-in. Sender address and base URL in `.env` (`MAIL_FROM`, `BETTER_AUTH_URL`). |
| A24 | Unknown birth time (M2) | Computed for 12:00 local. Ascendant, houses, Bhava Chalit, D9 lagna and house explanations hidden; North chart uses the Moon's sign as house 1 ("Moon chart"). Moon also computed at 00:00:00 and 23:59:59 local: if its sign or nakshatra changes, warn "Moon sign/nakshatra uncertain: X or Y" and mark the dasha uncertain. APPROX: everything shown, with warnings. |
| A25 | Chart display (M2) | North: houses fixed, sign numbers (Devanagari digits in Hindi). South: signs fixed, sign names, lagna cell marked with a diagonal. Planet labels Su Mo Ma Me Ju Ve Sa Ra Ke / सू चं मं बु गु शु श रा के; lagna As / ल; retrograde (R) / (व), not shown for Rahu/Ketu (always retrograde as mean nodes). Degree toggle. Chosen style saved per user. |
| A26 | Versions (M2) | "Saved" lists only the latest version of each Kundali; each Kundali has a History page; editing always creates a new version. |
| A27 | Manglik (M3) | Mars counted by sign from **Lagna, Moon and Venus**, each reported separately. House set is a user setting: default `1,2,4,7,8,12`, toggle `1,4,7,8,12`. Combined severity from how many references show dosha (0 none, 1 low, 2–3 high); Mars in own sign (Aries, Scorpio) or exalted (Capricorn) lowers it one step, shown as "reduced". Unknown birth time: Lagna reference skipped. All rules `TODO(astro-verify)`. |
| A28 | Matching systems (M3) | North Indian **Ashtakoota** (8 kootas, 36 points, per-koota breakdown) and South Indian **Dashakoota** (10 porutham, match/partial/no per porutham) as separate modes. Engine must match JHora; owner supplies JHora matching cases as golden data. |
| A29 | Cancellations (M3) | Show **raw and adjusted** score. Cancellations (Nadi, Bhakoot, Manglik parihara) each cite a source and have an on/off toggle in the user's matching settings (sent to the engine in the request). A cancelled dosha restores that koota's full points in the adjusted score. Every scoring table and cancellation rule is a draft (`TODO(astro-verify)`) until confirmed against JHora or a Pandit; the UI labels them unverified. |
| A30 | Panchang (M3) | Request: local `date`, `utc_offset_seconds`, place, `config`. Hindu day = sunrise to next sunrise. Each element (Tithi, Nakshatra, Yoga, Karana) listed with start/end for every one that occurs in that day; Vara at sunrise. Sunrise per `config.sunrise`. Rahu Kaal, Yamaganda, Gulika: day (sunrise–sunset) in 8 parts by weekday. Abhijit: 8th of 15 day muhurtas. No sunrise (polar) → 422. |
| A31 | PDF reports (M4) | Server-side PDF: a Next.js route renders a dedicated print page in headless Chromium (Playwright) and returns the PDF. The print page needs no session: it takes a short-lived signed token, so generation can later move to a queue worker without cookies. Generation sits behind one `renderPdf()` function (swap point for a worker). The same print-styled page stays available to users as a "Print / Save as PDF" fallback in the browser. English and Hindi reports. |
| A32 | File storage (M4) | Storage adapter interface (`put` / `get` / `delete`), driver chosen by env `STORAGE_DRIVER`: `postgres` (default, bytes in a `stored_files` table) or `s3` (S3-compatible: AWS S3, Cloudflare R2, MinIO; env `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`). Pandit logos: PNG, JPEG or SVG, max 300 KB, type checked by content, SVG sanitized (scripts, event handlers, `foreignObject` and external references removed) and served with a restrictive CSP. |
| A33 | Pandit notes (M4) | Client notes and chart notes are timelines of separate notes (author, time), private to the Pandit. `Client.notes` replaced by `ClientNote`. PDF reports include both chart notes and (for client charts) client notes (owner, M5). |
| A34 | Admin (M5) | `/admin`, role ADMIN only: stats (users, Pandits, Kundalis, charts, matches, clients), user list with search and role filter. **Create Pandit = invite:** admin enters name + email; an existing account is promoted to PANDIT, otherwise an account (email treated as verified) is created and an invite email sends a 1-hour set-password link (resendable). **Disable/enable** any non-admin account: sets `banned`, revokes all sessions, blocks sign-in with "account disabled". First admin: sign up normally, then `web/scripts/set-role.mjs <email> ADMIN`. |
| A35 | Accessibility gate (M5) | axe-core (WCAG 2.1 A/AA rules) runs in e2e on every main page, both viewports, signed in as each role; violations fail the suite. Lighthouse (mobile) via `npm run lighthouse` on public pages against a production build, targets perf ≥ 90, a11y ≥ 95. |

---

## 0. Brand & product family

Brand name: **JYOTRIX** — tagline: "The Complete Astrology Ecosystem". Use "Jyotrix" everywhere (app name, page titles, PDF reports, emails, package names: jyotrix-web, jyotrix-engine, jyotrix-rules). Hindi display name: ज्योत्रिक्स (keep configurable in i18n — see A4).

Logo/wordmark: "JYOTRIX" in uppercase, letter-spaced, gold gradient (theme accent color), small uppercase tagline below. Sub-product names show as "Jyotrix <Module>" with a thin gold line icon each.

Product modules (sub-brands). Build the app so each module is a separate route group + nav entry, and future modules can be added without restructuring:

| Module | Purpose | v1 status |
|---|---|---|
| Jyotrix Kundali | Birth charts & calculations | Build in v1 |
| Jyotrix Panchang | Tithi, Muhurat & calendar | Build in v1 (Panchang; Muhurat later) |
| Jyotrix Pro | Professional astrologer suite (Pandit panel, CRM, reports) | Build in v1 |
| Jyotrix API | Developer infrastructure (= the AGPL engine, public API later) | Engine built in v1; public API keys/docs later |
| Jyotrix Learn | Astrology learning academy | Later — placeholder "Coming soon" card only |
| Jyotrix Research | Astronomy & astrology research | Later — placeholder |
| Jyotrix Connect | Pandit and user community | Later — placeholder |
| Jyotrix AI | Intelligent chart assistant | Later — placeholder |

Marriage matching lives under Jyotrix Kundali. Home screen shows the module grid (icon + name + one-line description, bilingual) with v1 modules active and others marked "Coming soon".

You are the lead engineer. Build a professional, fast, mobile-first web app for Vedic astrology (Kundali) that serves two audiences: normal users and Pandits (professional astrologers). Work milestone by milestone (see "Milestones"). After each milestone: run all tests, summarize what was done, list open issues, and STOP for review before the next one.

## 1. Locked decisions (do not change without asking)

| Area | Decision |
|---|---|
| Web app | Next.js (App Router) + TypeScript, full-stack |
| Calculation engine | Separate Python service: FastAPI + pyswisseph (Swiss Ephemeris) |
| Engine license | Engine repo/folder is AGPL-3.0, open source. Web app talks to it only over HTTP API, never imports it |
| Database | PostgreSQL + Prisma |
| Auth | ~~Auth.js / NextAuth Credentials~~ → Better Auth (A1). Email + password, argon2 hashing, email verification + password reset |
| Languages | Hindi + English at launch (next-intl), full UI + interpretation text; user toggle, saved per user |
| Monetization | None in v1. No payments code. Keep schema extensible |
| Hosting | Decide later. ~~v1 runs locally via docker-compose~~ → native local dev (A17) |
| Email | Nodemailer via SMTP env vars; Mailpit in dev for verification/reset emails |
| Roles | USER, PANDIT, ADMIN. Pandit accounts are created by Admin only (no self-signup as Pandit) |
| Chart style | North Indian default, South Indian selectable |
| Ayanamsha | Default Lahiri. Selectable: KP, Raman, True Chitrapaksha, Yukteshwar, Fagan-Bradley |
| House system | Default Whole Sign. Selectable: Sripati Bhava, Placidus |
| Presets | PARASHARI = Lahiri + Whole Sign (+ Sripati for Bhava Chalit). KP = KP ayanamsha + Placidus |
| Rahu/Ketu | Mean node default, True node selectable |
| Place search | Offline GeoNames DB (cities15000 or larger) + IANA tzdb for historical timezone/DST resolution |
| Ephemeris | Swiss Ephemeris .se1 data files (NOT the Moshier fallback). Fail loudly if files missing |

## 2. Repository structure (monorepo)

```
/
├── engine/                 # jyotrix-engine, AGPL-3.0, Python 3.12, FastAPI, pyswisseph
│   ├── LICENSE             # AGPL-3.0
│   ├── app/
│   │   ├── api/            # HTTP routes (versioned: /v1/...)
│   │   ├── core/           # pure calculation modules, no I/O
│   │   │   ├── ephemeris.py    # swe wrapper, flags, ayanamsha
│   │   │   ├── houses.py       # whole sign, sripati, placidus
│   │   │   ├── vargas.py       # divisional charts
│   │   │   ├── nakshatra.py
│   │   │   ├── dasha/vimshottari.py
│   │   │   ├── panchang.py
│   │   │   └── matching.py     # ashtakoota + manglik
│   │   ├── schemas/        # pydantic request/response models
│   │   └── version.py      # ENGINE_VERSION, EPHEMERIS_VERSION
│   ├── ephe/               # .se1 files (gitignored, download script)
│   └── tests/
│       ├── golden/         # reference charts (JSON) — see §8
│       └── ...
├── web/                    # jyotrix-web, Next.js app (private/proprietary)
│   ├── app/[locale]/...
│   ├── components/
│   ├── lib/engine-client.ts    # typed HTTP client to engine
│   ├── prisma/
│   ├── messages/{en,hi}.json
│   └── ...
├── rules-data/             # jyotrix-rules, interpretation content, YAML, bilingual
│   ├── planets-in-houses.yaml
│   ├── planets-in-signs.yaml
│   ├── nakshatras.yaml
│   ├── doshas.yaml
│   └── ...
├── geo/                    # GeoNames import scripts
├── docs/
│   └── theme-reference.png # theme mockup (4 variants)
└── docker-compose.yml
```

## 3. Core architecture rules

- **Calculation ≠ Interpretation.** Engine returns numbers only (longitudes, signs, houses, dashas, scores). Interpretation text lives in `rules-data/` YAML and is applied in the web app. Never hardcode meaning text in engine code.
- **Engine is stateless and deterministic.** Same input + same engine version → identical output. No DB in engine.
- **Immutable birth record.** BirthRecord (name, date, local time, place, lat, long, tz id, resolved UTC offset) is saved once and never edited silently. Editing creates a new version.
- **Charts are snapshots.** Each Chart stores: birthRecordId, config (ayanamsha, house system, node type, preset), engineVersion, ephemerisVersion, and the full JSON result. Changing config creates a new chart, never overwrites an old one.
- **Config-driven, not tradition-hardcoded.** Ayanamsha, house system, node type are independent parameters; presets only pick combinations.
- Every interpretation rule cites its source (e.g., BPHS chapter/verse, Phaladeepika) in YAML `source:` field. Rules without a source are flagged `source: unverified`.
- **Never invent astrology data or expected test values.** If unsure of a classical rule, leave a `TODO(astro-verify)` and list it in the milestone summary.

## 4. Engine API (v1)

All calculation endpoints POST, JSON, versioned under `/v1`. Input always includes `datetime_utc`, `lat`, `lon`, and `config`.

- `/v1/chart` → ascendant, 9 grahas (Sun–Saturn, Rahu, Ketu) with sidereal longitude, latitude, speed, retrograde flag, sign, degree-in-sign, nakshatra, pada, nakshatra lord; houses/cusps per house system; D1 and D9 placements; Bhava Chalit (Sripati) when preset = PARASHARI (see A3)
- `/v1/dasha/vimshottari` → Mahadasha + Antardasha + Pratyantar tree with start/end dates (120-year cycle from Moon nakshatra balance)
- `/v1/panchang` → for date + place: Tithi, Nakshatra, Yoga, Karana, Vara, sunrise, sunset, moonrise, Rahu Kaal, Yamaganda, Gulika Kaal, Abhijit Muhurta (with end times)
- `/v1/matching` → Ashtakoota Guna Milan (8 kootas, 36 points, per-koota breakdown) + Manglik status for both + basic cancellation flags
- `/v1/health` → engine version, ephemeris version, ephe files present (GET — A18)

Use `swe.set_sid_mode` + `FLG_SIDEREAL | FLG_SPEED | FLG_SWIEPH`. Ketu = Rahu + 180°. Use `swe.rise_trans` for sunrise/sunset (Hindu sunrise convention: disc center or upper limb — make it a config option, default upper limb with refraction; document the choice).

Later milestones (design the code so they plug in cleanly, do NOT build now): D2–D60 vargas, Yogini/Ashtottari dasha, Shadbala, Ashtakavarga, yogas, transits, KP sub-lords.

## 5. Web app features (v1)

### Normal user
- Sign up / login (email + password), language toggle (Hindi/English), theme picker
- Create Kundali: name, DOB, exact birth time, birthplace (GeoNames autocomplete, works offline — A15)
- Save multiple Kundalis (self, family)
- Kundali view: North/South chart (SVG, crisp, scalable), planet table, Nakshatra, current Mahadasha/Antardasha, D9 chart
- Plain-language explanation per planet/house (from rules-data), bilingual
- Dosha check: Manglik (Kaal Sarp can be TODO)
- Marriage matching between two saved Kundalis or new details
- Daily Panchang for a chosen place (default: user's saved place)

### Pandit (role PANDIT)
Everything a user has, plus:
- Client CRM: client list, search, client profile, multiple birth records and charts per client, private notes on client and per chart
- Technical chart view: full degree tables, speed, retrograde, nakshatra pada, house cusps, config switcher (Parashari/KP, ayanamsha, houses, node) — switching creates a new chart snapshot
- PDF Kundali report for a client: Pandit name + logo, chart, tables, dasha, notes, bilingual. Generate server-side (e.g., Playwright print of a dedicated print route)

### Admin (role ADMIN)
- Create/disable Pandit accounts, list/search users, basic stats (users, Pandits, charts created)
- First admin created via seed script/CLI

## 6. UI / UX

### Responsive strategy — separate layouts, not just scaling
- **Mobile (<768px):** primary target. Bottom tab bar — USER: Home, Kundali, Panchang, Matching, Saved. PANDIT: Home, Kundali, Panchang, Clients, Saved. (Mockup labels like "Consultation" are placeholders; no consultation booking in v1.) Stacked cards, chart full width.
- **Tablet (768–1279px):** two-column cards, bottom nav becomes compact side rail.
- **Desktop/laptop (≥1280px):** separate layout — left sidebar navigation, top bar, multi-panel workspace (chart left, tables + dasha right, notes panel for Pandits). Pandit CRM uses a data table view on desktop and a card list on mobile.
- Implement as distinct layout components per breakpoint where needed, not one layout squeezed.

### Theme (see docs/theme-reference.png)
Style: dark, premium, "engraved" look — fine thin gold/metallic line art, cards with 1px light border + subtle inner glow, rounded corners (~16px), soft gradient backgrounds, minimal shadows, elegant serif-ish headings + clean sans body. Charts drawn as thin metallic line art (North Indian diamond chart in the same line style as the mockup's wheel).

Four selectable themes (CSS variables, Tailwind theme tokens, persisted per user). Default = Terracotta:

| Theme | Background | Card | Line / accent | Text |
|---|---|---|---|---|
| Terracotta (default) | #6E2A17 | #8A3A22 | #E8C9A0 | #F6E7D4 |
| Midnight Navy | #0D1F3F | #16305C | #D9B77E | #E6ECF5 |
| Sage | #2C3A33 | #3B4D43 | #C9D6C4 | #E9EFE6 |
| Plum Night | #221A1E | #33262D | #D8A88A | #F0E4DF |

(Hex values are approximations from the mockup — refine visually but keep the mood.) Also a light-mode toggle per theme (header icon as in mockup). All themes must pass WCAG AA contrast for body text. Devanagari font support (e.g., Noto Sans Devanagari / Noto Serif Devanagari) must look as good as English.

### Performance
- Lighthouse mobile ≥ 90 performance, ≥ 95 accessibility
- Server components by default; client components only where interactive
- Chart SVG rendered server-side where possible; no heavy chart libraries
- Engine results cached in DB (chart snapshot) — never recalculated on page view

## 7. Data model (Prisma, starting point)

User (id, email, passwordHash, name, role, locale, theme, emailVerifiedAt, disabledAt), PanditProfile (userId, displayName, logoUrl, phone, bio), Client (id, panditId, name, phone, email, notes), BirthRecord (id, ownerUserId, clientId?, name, birthDateLocal, birthTimeLocal, placeName, geonameId, lat, lon, tzId, utcOffsetMinutes → **utcOffsetSeconds (A2)**, datetimeUtc, version, supersedesId?), Chart (id, birthRecordId, preset, ayanamsha, houseSystem, nodeType, engineVersion, ephemerisVersion, resultJson, createdAt), ChartNote (id, chartId, authorId, body), MatchResult (id, chartAId, chartBId, engineVersion, resultJson), Place (GeoNames import: geonameId, name, asciiName, altNamesHi?, admin1, country, lat, lon, tzId, population).

Birth time unknown/approximate: add timeAccuracy enum (EXACT, APPROX, UNKNOWN) and show a warning on charts.

## 8. Testing & accuracy (non-negotiable)

- **Engine:** pytest. Unit tests per module. Golden tests in `engine/tests/golden/*.json`: owner supplies reference charts (from Jagannatha Hora) with expected values. Tolerance: planet longitude ±1 arc-minute, ascendant ±1 arc-minute, dasha dates ±1 day. Do not fabricate golden values — create the folder, format spec, and loader; mark tests skip until data is added.
- **Edge cases to test:** births near sign/nakshatra boundaries, near midnight, historical India timezones (pre-1947 offsets, IST +05:30 changes, wartime +06:30), DST countries, southern hemisphere, high latitudes (Placidus failure → fallback with warning).
- **Web:** Vitest for logic, Playwright e2e for: signup/login, create Kundali, matching, Panchang, Pandit creates client + chart + PDF, admin creates Pandit. Test both mobile and desktop viewports.
- CI script (`npm test`) runs everything.

## 9. Security & quality

- argon2 password hashing, rate-limited login, CSRF-safe auth, secure cookies
- Role checks enforced server-side on every route/action (Pandit can only see own clients)
- Input validation with Zod (web) and Pydantic (engine)
- `.env.example` for all secrets; never commit secrets
- ESLint + Prettier (web), ruff + mypy (engine)
- Clear README with setup: download ephe files, import GeoNames, run the stack, seed admin

## 10. Milestones (stop after each for review)

- **M0 — Scaffolding:** monorepo, local runtime (A17), Jyotrix wordmark + Home module grid (v1 modules active, others "Coming soon"), engine `/v1/health`, Next.js with i18n (en/hi), Tailwind theme tokens for the 4 themes, base layouts (mobile bottom nav + desktop sidebar), Prisma schema + migration, lint/test tooling.
- **M1 — Engine core:** ephemeris wrapper, all ayanamshas, 3 house systems, mean/true node, nakshatra/pada, D1 + D9, Vimshottari, `/v1/chart`, `/v1/dasha/vimshottari`, golden-test harness, edge-case tests.
- **M2 — Places + Kundali UX:** GeoNames import + historical tz resolution, auth (email/password, verify, reset), create/save Kundali, North + South SVG charts, planet table, dasha view, bilingual explanations from rules-data (start with planets-in-houses and planets-in-signs).
- **M3 — Panchang + Matching:** engine endpoints + UI, Manglik check.
- **M4 — Pandit panel:** client CRM, notes, config switcher with chart snapshots, technical tables, PDF report, desktop multi-panel workspace.
- **M5 — Admin + polish:** admin panel, Lighthouse/accessibility pass, e2e suite, README, TODO(astro-verify) list.
