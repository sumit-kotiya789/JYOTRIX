"""Marriage matching from both Moons: North Indian Ashtakoota (8 kootas, 36 points) and South
Indian Dashakoota (10 porutham), plus cancellation (parihara) checks. Spec A28, A29.

DRAFT. Every table and rule here is the commonly published version, written without checking
a classical text. TODO(astro-verify): confirm each table and rule against JHora output or a
Pandit; owner-supplied JHora cases go in tests/golden/matching/. Rule ids are stable; names,
descriptions and source citations live in rules-data/matching.yaml.

Nakshatras 1 = Ashwini .. 27 = Revati, signs 1 = Aries .. 12 = Pisces.
"""

from dataclasses import dataclass, field

# ---- shared ----

SIGN_LORD = {
    1: "MARS", 2: "VENUS", 3: "MERCURY", 4: "MOON", 5: "SUN", 6: "MERCURY",
    7: "VENUS", 8: "MARS", 9: "JUPITER", 10: "SATURN", 11: "SATURN", 12: "JUPITER",
}  # fmt: skip

# Natural (naisargika) friendships, BPHS ch. 3. Anything not listed is neutral.
# TODO(astro-verify)
FRIENDS = {
    "SUN": {"MOON", "MARS", "JUPITER"},
    "MOON": {"SUN", "MERCURY"},
    "MARS": {"SUN", "MOON", "JUPITER"},
    "MERCURY": {"SUN", "VENUS"},
    "JUPITER": {"SUN", "MOON", "MARS"},
    "VENUS": {"MERCURY", "SATURN"},
    "SATURN": {"MERCURY", "VENUS"},
}
ENEMIES = {
    "SUN": {"VENUS", "SATURN"},
    "MOON": set(),
    "MARS": {"MERCURY"},
    "MERCURY": {"MOON"},
    "JUPITER": {"MERCURY", "VENUS"},
    "VENUS": {"SUN", "MOON"},
    "SATURN": {"SUN", "MOON", "MARS"},
}


def relation(a: str, b: str) -> str:
    """How planet `a` regards `b`: F friend, N neutral, E enemy."""
    return "F" if b in FRIENDS[a] else "E" if b in ENEMIES[a] else "N"


@dataclass(frozen=True)
class Moon:
    sign: int
    nakshatra: int
    pada: int
    degree_in_sign: float


def star_count(start: int, end: int) -> int:
    """Nakshatras from `start` to `end`, both inclusive (1..27)."""
    return (end - start) % 27 + 1


def sign_count(start: int, end: int) -> int:
    """Signs from `start` to `end`, both inclusive (1..12)."""
    return (end - start) % 12 + 1


# ---- Ashtakoota tables (TODO(astro-verify): all) ----

# Varna rank: 4 Brahmin (water signs), 3 Kshatriya (fire), 2 Vaishya (earth), 1 Shudra (air).
VARNA = {4: 4, 8: 4, 12: 4, 1: 3, 5: 3, 9: 3, 2: 2, 6: 2, 10: 2, 3: 1, 7: 1, 11: 1}

# Vashya groups: 1 Chatushpada (quadruped), 2 Manava (human), 3 Jalachara (water),
# 4 Vanachara (wild), 5 Keeta (insect). Sagittarius and Capricorn split at 15 deg.
VASHYA_FIXED = {1: 1, 2: 1, 3: 2, 4: 3, 5: 4, 6: 2, 7: 2, 8: 5, 11: 2, 12: 3}
# VASHYA_SCORE[groom group][bride group]
VASHYA_SCORE = {
    1: {1: 2.0, 2: 1.0, 3: 1.0, 4: 0.5, 5: 1.0},
    2: {1: 1.0, 2: 2.0, 3: 0.5, 4: 0.0, 5: 1.0},
    3: {1: 1.0, 2: 0.5, 3: 2.0, 4: 1.0, 5: 1.0},
    4: {1: 0.5, 2: 0.0, 3: 1.0, 4: 2.0, 5: 0.0},
    5: {1: 1.0, 2: 1.0, 3: 1.0, 4: 0.0, 5: 2.0},
}

# Taras 3 (Vipat), 5 (Pratyari), 7 (Naidhana) are inauspicious.
BAD_TARAS = {3, 5, 7}

YONI_ANIMALS = (
    "HORSE", "ELEPHANT", "SHEEP", "SERPENT", "DOG", "CAT", "RAT",
    "COW", "BUFFALO", "TIGER", "DEER", "MONKEY", "MONGOOSE", "LION",
)  # fmt: skip
# Animal index (0-based into YONI_ANIMALS) for nakshatras 1..27.
YONI = (0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 1)
# Symmetric points table, rows/columns in YONI_ANIMALS order.
YONI_SCORE = (
    (4, 2, 2, 3, 2, 2, 2, 1, 0, 1, 3, 3, 2, 1),
    (2, 4, 3, 3, 2, 2, 2, 2, 3, 1, 2, 3, 2, 0),
    (2, 3, 4, 2, 1, 2, 1, 3, 3, 1, 2, 0, 3, 1),
    (3, 3, 2, 4, 2, 1, 1, 1, 1, 2, 2, 2, 0, 2),
    (2, 2, 1, 2, 4, 2, 1, 2, 2, 1, 0, 2, 1, 1),
    (2, 2, 2, 1, 2, 4, 0, 2, 2, 1, 3, 3, 2, 1),
    (2, 2, 1, 1, 1, 0, 4, 2, 2, 2, 2, 2, 1, 2),
    (1, 2, 3, 1, 2, 2, 2, 4, 3, 0, 3, 2, 2, 1),
    (0, 3, 3, 1, 2, 2, 2, 3, 4, 1, 2, 2, 2, 1),
    (1, 1, 1, 2, 1, 1, 2, 0, 1, 4, 1, 1, 2, 1),
    (3, 2, 2, 2, 0, 3, 2, 3, 2, 1, 4, 2, 2, 1),
    (3, 3, 0, 2, 2, 3, 2, 2, 2, 1, 2, 4, 3, 2),
    (2, 2, 3, 0, 1, 2, 1, 2, 2, 2, 2, 3, 4, 2),
    (1, 0, 1, 2, 1, 1, 2, 1, 1, 1, 1, 2, 2, 4),
)

# Graha Maitri points by the pair of relations (sorted), same lord = 5.
MAITRI_SCORE = {"FF": 5.0, "FN": 4.0, "NN": 3.0, "EF": 1.0, "EN": 0.5, "EE": 0.0}

# Gana: 1 Deva, 2 Manushya, 3 Rakshasa, for nakshatras 1..27.
GANA = (1, 2, 3, 2, 1, 2, 1, 1, 3, 3, 2, 2, 1, 3, 1, 3, 1, 3, 3, 2, 2, 1, 3, 3, 2, 2, 1)
# GANA_SCORE[groom gana][bride gana]
GANA_SCORE = {
    1: {1: 6.0, 2: 6.0, 3: 0.0},
    2: {1: 5.0, 2: 6.0, 3: 0.0},
    3: {1: 1.0, 2: 0.0, 3: 6.0},
}

# Bhakoot: these sign-distance pairs (from each Moon to the other) score 0, others 7.
BAD_BHAKOOT = ({2, 12}, {5, 9}, {6, 8})

# Nadi: 1 Adi, 2 Madhya, 3 Antya, repeating 1 2 3 3 2 1 from Ashwini.
NADI_CYCLE = (1, 2, 3, 3, 2, 1)

KOOTA_MAX = {
    "VARNA": 1.0, "VASHYA": 2.0, "TARA": 3.0, "YONI": 4.0,
    "GRAHA_MAITRI": 5.0, "GANA": 6.0, "BHAKOOT": 7.0, "NADI": 8.0,
}  # fmt: skip


def vashya_group(sign: int, degree_in_sign: float) -> int:
    if sign == 9:
        return 2 if degree_in_sign < 15 else 1
    if sign == 10:
        return 1 if degree_in_sign < 15 else 3
    return VASHYA_FIXED[sign]


def tara(start: int, end: int) -> int:
    """Tara 1..9 of nakshatra `end` counted from `start`."""
    return (star_count(start, end) - 1) % 9 + 1


def nadi(nakshatra: int) -> int:
    return NADI_CYCLE[(nakshatra - 1) % 6]


def bhakoot_distance(groom: Moon, bride: Moon) -> tuple[int, int]:
    """(groom's sign counted from bride's, bride's counted from groom's)."""
    return sign_count(bride.sign, groom.sign), sign_count(groom.sign, bride.sign)


def maitri_points(lord_a: str, lord_b: str) -> float:
    if lord_a == lord_b:
        return 5.0
    pair = "".join(sorted(relation(lord_a, lord_b) + relation(lord_b, lord_a)))
    return MAITRI_SCORE[pair]


# ---- cancellations (parihara), spec A29 ----

CANCELLATIONS = (
    "NADI_SAME_RASI_DIFF_NAKSHATRA",
    "NADI_SAME_NAKSHATRA_DIFF_RASI",
    "NADI_SAME_NAKSHATRA_DIFF_PADA",
    "BHAKOOT_SAME_LORD",
    "BHAKOOT_FRIENDLY_LORDS",
    "MANGLIK_BOTH",
)
CANCELS_KOOTA = {
    "NADI_SAME_RASI_DIFF_NAKSHATRA": "NADI",
    "NADI_SAME_NAKSHATRA_DIFF_RASI": "NADI",
    "NADI_SAME_NAKSHATRA_DIFF_PADA": "NADI",
    "BHAKOOT_SAME_LORD": "BHAKOOT",
    "BHAKOOT_FRIENDLY_LORDS": "BHAKOOT",
}


def cancellation_applies(rule: str, groom: Moon, bride: Moon, both_manglik: bool) -> bool:
    """Whether the condition of `rule` holds (independent of the dosha being present).
    TODO(astro-verify): each condition."""
    lg, lb = SIGN_LORD[groom.sign], SIGN_LORD[bride.sign]
    match rule:
        case "NADI_SAME_RASI_DIFF_NAKSHATRA":
            return groom.sign == bride.sign and groom.nakshatra != bride.nakshatra
        case "NADI_SAME_NAKSHATRA_DIFF_RASI":
            return groom.nakshatra == bride.nakshatra and groom.sign != bride.sign
        case "NADI_SAME_NAKSHATRA_DIFF_PADA":
            return groom.nakshatra == bride.nakshatra and groom.pada != bride.pada
        case "BHAKOOT_SAME_LORD":
            return lg == lb
        case "BHAKOOT_FRIENDLY_LORDS":
            return lg != lb and relation(lg, lb) == "F" and relation(lb, lg) == "F"
        case "MANGLIK_BOTH":
            return both_manglik
    raise ValueError(rule)


@dataclass(frozen=True)
class Cancellation:
    id: str
    enabled: bool
    applies: bool  # condition holds
    effective: bool  # enabled, applies, and the dosha it cancels is present


@dataclass
class Koota:
    id: str
    max_points: float
    points: float
    groom: int | str  # group/category/lord/count behind the score, for display
    bride: int | str
    adjusted_points: float = 0.0
    cancelled_by: list[str] = field(default_factory=list)


def ashtakoota(groom: Moon, bride: Moon) -> list[Koota]:
    lg, lb = SIGN_LORD[groom.sign], SIGN_LORD[bride.sign]
    vg, vb = (
        vashya_group(groom.sign, groom.degree_in_sign),
        vashya_group(bride.sign, bride.degree_in_sign),
    )
    t_groom, t_bride = (
        tara(bride.nakshatra, groom.nakshatra),
        tara(groom.nakshatra, bride.nakshatra),
    )
    yg, yb = YONI[groom.nakshatra - 1], YONI[bride.nakshatra - 1]
    gg, gb = GANA[groom.nakshatra - 1], GANA[bride.nakshatra - 1]
    d_groom, d_bride = bhakoot_distance(groom, bride)
    ng, nb = nadi(groom.nakshatra), nadi(bride.nakshatra)
    points: dict[str, tuple[float, int | str, int | str]] = {
        "VARNA": (1.0 if VARNA[groom.sign] >= VARNA[bride.sign] else 0.0, VARNA[groom.sign],
                  VARNA[bride.sign]),
        "VASHYA": (VASHYA_SCORE[vg][vb], vg, vb),
        "TARA": ((t_groom not in BAD_TARAS) * 1.5 + (t_bride not in BAD_TARAS) * 1.5,
                 t_groom, t_bride),
        "YONI": (float(YONI_SCORE[yg][yb]), YONI_ANIMALS[yg], YONI_ANIMALS[yb]),
        "GRAHA_MAITRI": (maitri_points(lg, lb), lg, lb),
        "GANA": (GANA_SCORE[gg][gb], gg, gb),
        "BHAKOOT": (0.0 if {d_groom, d_bride} in BAD_BHAKOOT else 7.0, d_groom, d_bride),
        "NADI": (0.0 if ng == nb else 8.0, ng, nb),
    }  # fmt: skip
    return [Koota(k, KOOTA_MAX[k], p, g, b, p) for k, (p, g, b) in points.items()]


def apply_cancellations(
    kootas: list[Koota], groom: Moon, bride: Moon, enabled: dict[str, bool], both_manglik: bool,
    manglik_dosha: bool,
) -> list[Cancellation]:  # fmt: skip
    """Fill adjusted points: an effective cancellation restores its koota's full points."""
    by_id = {k.id: k for k in kootas}
    out = []
    for rule in CANCELLATIONS:
        applies = cancellation_applies(rule, groom, bride, both_manglik)
        koota = by_id.get(CANCELS_KOOTA.get(rule, ""))
        dosha_present = koota.points == 0 if koota else manglik_dosha
        effective = enabled.get(rule, True) and applies and dosha_present
        if effective and koota:
            koota.adjusted_points = koota.max_points
            koota.cancelled_by.append(rule)
        out.append(Cancellation(rule, enabled.get(rule, True), applies, effective))
    return out


# ---- Dashakoota (10 porutham) (TODO(astro-verify): all) ----

MAHENDRA_COUNTS = {4, 7, 10, 13, 16, 19, 22, 25}

# Vasya signs for each sign (South Indian list).
VASYA = {
    1: {5, 8}, 2: {4, 7}, 3: {6}, 4: {8, 9}, 5: {7}, 6: {12, 3},
    7: {10, 6}, 8: {4}, 9: {12}, 10: {1, 11}, 11: {1}, 12: {10},
}  # fmt: skip

# Rajju 1 Pada (feet), 2 Kati (waist), 3 Nabhi (navel), 4 Kantha (neck), 5 Siro (head):
# each run of 9 nakshatras goes 1 2 3 4 5 4 3 2 1.
RAJJU_CYCLE = (1, 2, 3, 4, 5, 4, 3, 2, 1)

# Vedha (mutually obstructing) nakshatra pairs.
VEDHA_PAIRS = {
    frozenset(p)
    for p in (
        (1, 18), (2, 17), (3, 16), (4, 15), (6, 22), (7, 21), (8, 20), (9, 19),
        (10, 27), (11, 26), (12, 25), (13, 24), (5, 14), (5, 23), (14, 23),
    )
}  # fmt: skip

PORUTHAMS = (
    "DINA", "GANA", "MAHENDRA", "STREE_DEERGHA", "YONI",
    "RASI", "RASI_ADHIPATI", "VASYA", "RAJJU", "VEDHA",
)  # fmt: skip


@dataclass(frozen=True)
class Porutham:
    id: str
    result: str  # MATCH | PARTIAL | NO
    groom: int | str
    bride: int | str


def rajju(nakshatra: int) -> int:
    return RAJJU_CYCLE[(nakshatra - 1) % 9]


def dashakoota(groom: Moon, bride: Moon) -> list[Porutham]:
    """Counts run from the bride's nakshatra/sign to the groom's (South Indian convention)."""
    c = star_count(bride.nakshatra, groom.nakshatra)
    gg, gb = GANA[groom.nakshatra - 1], GANA[bride.nakshatra - 1]
    yg, yb = YONI[groom.nakshatra - 1], YONI[bride.nakshatra - 1]
    yoni_points = YONI_SCORE[yg][yb]
    d_groom, d_bride = bhakoot_distance(groom, bride)
    lg, lb = SIGN_LORD[groom.sign], SIGN_LORD[bride.sign]
    rel = {relation(lg, lb), relation(lb, lg)}
    rg, rb = rajju(groom.nakshatra), rajju(bride.nakshatra)

    def yes(cond: bool) -> str:
        return "MATCH" if cond else "NO"

    rasi = (
        "NO" if {d_groom, d_bride} in ({2, 12}, {6, 8})
        else "PARTIAL" if {d_groom, d_bride} == {5, 9}
        else "MATCH"
    )  # fmt: skip
    results: dict[str, tuple[str, int | str, int | str]] = {
        "DINA": (yes(c % 9 in {0, 2, 4, 6, 8}), c, c),
        "GANA": (
            "MATCH" if gg == gb else "PARTIAL" if {gg, gb} == {1, 2} else "NO", gg, gb
        ),
        "MAHENDRA": (yes(c in MAHENDRA_COUNTS), c, c),
        "STREE_DEERGHA": ("MATCH" if c > 13 else "PARTIAL" if c >= 9 else "NO", c, c),
        "YONI": (
            "MATCH" if yoni_points >= 3 else "PARTIAL" if yoni_points == 2 else "NO",
            YONI_ANIMALS[yg], YONI_ANIMALS[yb],
        ),
        "RASI": (rasi, d_groom, d_bride),
        "RASI_ADHIPATI": (
            "MATCH" if lg == lb or rel == {"F"} else "NO" if "E" in rel else "PARTIAL", lg, lb
        ),
        "VASYA": (yes(groom.sign in VASYA[bride.sign] or bride.sign in VASYA[groom.sign]),
                  groom.sign, bride.sign),
        "RAJJU": (yes(rg != rb), rg, rb),
        "VEDHA": (yes(frozenset((groom.nakshatra, bride.nakshatra)) not in VEDHA_PAIRS),
                  groom.nakshatra, bride.nakshatra),
    }  # fmt: skip
    return [Porutham(k, r, g, b) for k, (r, g, b) in results.items()]
