"""Signs, nakshatras, padas. Multiply before dividing so exact boundaries (e.g. 40.0 deg)
land in the next segment instead of slipping back on float rounding of 13.333...
"""

import math

SIGNS = (
    "ARIES", "TAURUS", "GEMINI", "CANCER", "LEO", "VIRGO",
    "LIBRA", "SCORPIO", "SAGITTARIUS", "CAPRICORN", "AQUARIUS", "PISCES",
)  # fmt: skip

NAKSHATRAS = (
    "ASHWINI", "BHARANI", "KRITTIKA", "ROHINI", "MRIGASHIRA", "ARDRA", "PUNARVASU",
    "PUSHYA", "ASHLESHA", "MAGHA", "PURVA_PHALGUNI", "UTTARA_PHALGUNI", "HASTA",
    "CHITRA", "SWATI", "VISHAKHA", "ANURADHA", "JYESHTHA", "MULA", "PURVA_ASHADHA",
    "UTTARA_ASHADHA", "SHRAVANA", "DHANISHTA", "SHATABHISHA", "PURVA_BHADRAPADA",
    "UTTARA_BHADRAPADA", "REVATI",
)  # fmt: skip

# Vimshottari lords in order from Ashwini, repeating every 9 nakshatras.
LORDS = ("KETU", "VENUS", "SUN", "MOON", "MARS", "RAHU", "JUPITER", "SATURN", "MERCURY")

NAKSHATRA_SPAN = 360.0 / 27


def norm(lon: float) -> float:
    return lon % 360.0


def sign(lon: float) -> int:
    """1 = Aries .. 12 = Pisces."""
    return math.floor(norm(lon) / 30) + 1


def degree_in_sign(lon: float) -> float:
    return norm(lon) - 30 * (sign(lon) - 1)


def nakshatra(lon: float) -> int:
    """1 = Ashwini .. 27 = Revati."""
    return math.floor(norm(lon) * 27 / 360) + 1


def pada(lon: float) -> int:
    """1..4; 108 padas of 3 deg 20 min from 0 Aries."""
    return math.floor(norm(lon) * 108 / 360) % 4 + 1


def lord(nak: int) -> str:
    return LORDS[(nak - 1) % 9]


def fraction_elapsed(lon: float) -> float:
    """Portion of the current nakshatra already traversed, [0, 1)."""
    x = norm(lon) * 27 / 360
    return x - math.floor(x)
