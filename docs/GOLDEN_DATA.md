# Golden data from Jagannatha Hora

Golden tests check the engine against charts you compute in Jagannatha Hora (JHora). Each chart is one JSON file in `engine/tests/golden/`. Until a file exists, the golden tests are skipped. Nothing in these files may be typed from memory or another program. Copy only what JHora shows.

Tolerances: planet and ascendant longitude ±1 arc-minute, dasha start dates ±1 day.

## 1. Before you start: record JHora's settings

The engine can be configured to match JHora, but only if we know exactly what JHora used. For every case, copy these settings **word for word** into `jhora_settings`. Menu names below are from JHora 8.x. If your version labels them differently, record what you see and add a screenshot.

| What | Where in JHora (8.x) | JSON field |
|---|---|---|
| Version | Help → About | `source.version` |
| Ayanamsa | Preferences → Calculation options → Ayanamsa | `jhora_settings.ayanamsa` |
| Rahu/Ketu mean or true | Preferences → Calculation options → nodes ("use true nodes" or similar) | `jhora_settings.nodes` |
| House / bhava system | Preferences → Calculation options → houses / bhava calculation | `jhora_settings.house_or_bhava_system` |
| Dasa year length | Preferences → Calculation options → year length used for dasas | `jhora_settings.dasa_year_length` |
| Sunrise definition | Preferences → Calculation options → sunrise (disc centre / upper limb, refraction) | `jhora_settings.sunrise_definition` |

Save a screenshot of each settings dialog once, as `engine/tests/golden/screens/settings-<what>.png`. If you change a setting between cases, add a new screenshot named after the case.

## 2. Enter the birth data

Enter the birth in JHora's birth data dialog, then copy the same values into `birth`:

| JSON field | What to copy |
|---|---|
| `date_local` | Birth date as entered, `YYYY-MM-DD` |
| `time_local` | Birth time as entered, `HH:MM:SS` |
| `utc_offset` | The time zone JHora used **including any DST/war-time correction**, e.g. `+05:30`, `+06:30`, `+05:21:10`, `-04:00`. This is the clock offset from UTC, not the place's modern zone. |
| `place` | Place name (for humans only) |
| `lat`, `lon` | As JHora shows them, e.g. `28 N 36' 50"`, `77 E 12' 32"` (decimal degrees also accepted, south and west negative) |

## 3. Copy the results

| JSON field | Where in JHora | Format |
|---|---|---|
| `expected.ascendant` | Rasi chart's planet position table (main window), row "Lagna" / "Asc" | As shown, e.g. `16 Ge 20' 21.84"` |
| `expected.grahas.SUN` … `KETU` | Same table, rows Sun, Moon, Mars, Mercury, Jupiter, Venus, Saturn, Rahu, Ketu | Same format |
| `expected.bhava_madhya` (optional) | Bhava/house cusp table with Sripati bhavas, "middle"/"madhya" column, houses 1–12 | Same format, 12 values |
| `expected.bhava_sandhi` (optional) | Same table, "start"/"sandhi" column, houses 1–12 | Same format, 12 values |
| `expected.vimshottari` | Dasas → Vimsottari. All 9 Mahadasha start dates; for 1–2 Mahadashas also their Antardasha start dates | `{"md": "RAHU", "start": "YYYY-MM-DD"}`, `{"md": "RAHU", "ad": "JUPITER", "start": "YYYY-MM-DD"}` |

Sign abbreviations understood: `Ar Ta Ge Cn Le Vi Li Sc Sg Cp Aq Pi`. Graha names in JSON: `SUN MOON MARS MERCURY JUPITER VENUS SATURN RAHU KETU`.

Bhava values matter: the engine's Sripati implementation (Porphyry cusps as madhya, their midpoints as sandhi) is marked `TODO(astro-verify)` until a JHora case confirms it.

## 4. Fill `config`

`config` tells the engine which settings to use so it matches JHora. Fill it from your recorded settings. If unsure, leave a note in `description` and I will map it.

| Field | Values |
|---|---|
| `preset` | `CUSTOM` (recommended for golden cases, so nothing is implied) |
| `ayanamsha` | `LAHIRI` (SE_SIDM_LAHIRI), `LAHIRI_1940`, `LAHIRI_VP285`, `LAHIRI_ICRC`, `TRUE_CHITRAPAKSHA`, `KP`, `KP_VP291`, `RAMAN`, `YUKTESHWAR`, `FAGAN_BRADLEY` |
| `house_system` | `WHOLE_SIGN`, `SRIPATI`, `PLACIDUS` |
| `node_type` | `MEAN`, `TRUE` |
| `bhava_chalit` | `true` if you copied bhava madhya/sandhi |
| `dasha_year_days` | `365.25`, `365.2425`, `360` |

## 5. Save the file

Copy `engine/tests/golden/_TEMPLATE.json` to `engine/tests/golden/case-001.json` (any name not starting with `_`), fill it, and run:

```
cd engine && uv run pytest tests/test_golden.py -v
```

A failing case prints every field that is off and by how much. Do not edit expected values to make a test pass. Tell me instead.

## 6. Which charts to record (aim for 10–15)

Cover the edge cases from the spec. One chart can cover several.

1. A normal modern Indian birth (baseline), Lahiri, mean nodes
2. Same birth with **true** nodes
3. Same birth with each dasa year length JHora offers that we support (365.25 / 365.2425 / 360)
4. Moon within ~10 arc-minutes of a nakshatra boundary
5. A planet or the ascendant within ~10 arc-minutes of a sign boundary
6. Birth within ~15 minutes of local midnight
7. India before 1947 (e.g. 1930s, check which offset JHora used)
8. India 1942–1945 war time (+06:30)
9. A DST country in summer (e.g. New York or London, July)
10. Southern hemisphere (e.g. Sydney, Johannesburg)
11. High latitude with Placidus (e.g. Tromsø, ~69.6° N): note what JHora does
12. KP: KP ayanamsa + Placidus
13. Sripati bhavas with madhya and sandhi copied (verifies the TODO above)
