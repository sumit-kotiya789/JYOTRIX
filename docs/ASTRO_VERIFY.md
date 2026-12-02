# Astrology items awaiting verification (`TODO(astro-verify)`)

Everything below works and is tested for internal consistency, but the astrological rule or text itself has not been confirmed against Jagannatha Hora (JHora) or a Pandit. Nothing here may go to launch unverified (spec §3: never invent astrology data).

How to close an item:
- **Calculations:** add JHora cases as golden data ([GOLDEN_DATA.md](GOLDEN_DATA.md)). When a case passes, remove the `TODO(astro-verify)` comment. When one fails, report it rather than editing the expected values.
- **Text:** a Pandit reviews the YAML entry, adds a chapter and verse `source:`, and sets `status: approved`.

## Calculations

| # | Item | Where | What to confirm | How |
|---|---|---|---|---|
| 1 | Sripati Bhava Chalit | `engine/app/core/houses.py` (`bhava_chalit`) | Porphyry cusps as bhava madhya, their midpoints as sandhi | JHora case with Sripati madhya + sandhi (GOLDEN_DATA §6, case 13) |
| 2 | Panchang day periods | `engine/app/core/panchang.py` (`RAHU_KAAL_PART`, `YAMAGANDA_PART`, `GULIKA_PART`, Abhijit) | Weekday part tables (8 parts of sunrise to sunset) and Abhijit as the 8th of 15 muhurtas | JHora Panchang cases (GOLDEN_DATA §7) |
| 3 | Manglik rules | `engine/app/core/manglik.py` | Counting by sign from Lagna, Moon and Venus; severity steps (1 reference = low, 2–3 = high); own sign or exaltation lowering one step | Pandit review; JHora if it reports Kuja dosha |
| 4 | Varna | `engine/app/core/matching.py` `VARNA` | Element-to-varna mapping and "groom ≥ bride" rule | JHora matching cases (GOLDEN_DATA §8) |
| 5 | Vashya | `VASHYA_FIXED`, `VASHYA_SCORE`, `vashya_group` | Sign groups, the 15° split of Sagittarius/Capricorn, the 5×5 points table | JHora matching cases, especially Sagittarius/Capricorn Moons |
| 6 | Tara | `BAD_TARAS`, `tara` | Taras 3/5/7 inauspicious, 1.5 points per direction | JHora matching cases |
| 7 | Yoni | `YONI`, `YONI_SCORE` | Nakshatra animals and the 14×14 points table | Several random JHora couples |
| 8 | Graha Maitri | `FRIENDS`, `ENEMIES`, `MAITRI_SCORE` | Natural friendships (BPHS) and the points per relation pair | JHora matching cases |
| 9 | Gana | `GANA`, `GANA_SCORE` | Nakshatra gana and the one-sided groom/bride table | One JHora case per gana pair |
| 10 | Bhakoot | `BAD_BHAKOOT` | 2/12, 5/9, 6/8 score 0, others 7 | Moons 6/8, 2/12, 5/9 apart |
| 11 | Nadi | `NADI_CYCLE` | Adi/Madhya/Antya pattern, same Nadi = 0 | Same-nakshatra cases |
| 12 | Cancellations (6 rules) | `CANCELLATIONS`, `cancellation_applies` | Each condition; that an effective cancellation restores full koota points | Pandit review + JHora if it shows adjusted scores |
| 13 | Dashakoota (10 porutham) | `dashakoota`, `MAHENDRA_COUNTS`, `VASYA`, `RAJJU_CYCLE`, `VEDHA_PAIRS` | Dina, Mahendra and Stree Deergha thresholds; Rasi and Rasi Adhipati rules; Vasya sign list; Rajju groups; Vedha pairs; what counts as "partial" | JHora (if it shows porutham) or a South Indian Pandit |

## Interpretation text (all `status: draft`, written by Claude, spec A14)

| # | File | Entries | Note |
|---|---|---|---|
| 14 | `rules-data/planets-in-houses.yaml` | 9 grahas × 12 houses | `source: unverified` |
| 15 | `rules-data/planets-in-signs.yaml` | 9 grahas × 12 signs | Rahu/Ketu dignities deliberately not stated (traditions differ) |
| 16 | `rules-data/matching.yaml` | 8 kootas, 10 porutham, 6 cancellations | Cancellation sources name the text each rule is commonly attributed to (Muhurta Chintamani, Vivaha Prakarana); **verses not checked**. Manglik mutual cancellation has no identified classical source. |
| 17 | `rules-data/doshas.yaml` | Manglik about / none / low / high / reduced | Kaal Sarp not covered (spec §5 allows TODO) |

The app labels this content as draft: the Kundali explanations and the Manglik section carry a draft note, and matching results show "awaiting verification".
