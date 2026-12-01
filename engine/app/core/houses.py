"""House systems: Whole Sign, Sripati, Placidus (Porphyry fallback near the poles)."""

from dataclasses import dataclass, field

import swisseph as swe

from app.core import ephemeris
from app.core.nakshatra import norm, sign

SWE_CODES = {"PLACIDUS": b"P", "SRIPATI": b"S", "PORPHYRY": b"O"}


@dataclass
class Houses:
    system: str  # requested
    system_used: str  # differs only on Placidus fallback
    cusps: list[float]  # start of houses 1-12
    ascendant: float
    mc: float
    warnings: list[str] = field(default_factory=list)


def compute(jd_ut: float, lat: float, lon: float, system: str) -> Houses:
    """Call inside `ephemeris.sidereal()`."""
    if system == "WHOLE_SIGN":
        _, asc, mc = ephemeris.house_cusps(jd_ut, lat, lon, b"O")
        first = (sign(asc) - 1) * 30.0
        return Houses(system, system, [norm(first + 30 * i) for i in range(12)], asc, mc)
    try:
        cusps, asc, mc = ephemeris.house_cusps(jd_ut, lat, lon, SWE_CODES[system])
        return Houses(system, system, cusps, asc, mc)
    except swe.Error:
        if system != "PLACIDUS":
            raise
    cusps, asc, mc = ephemeris.house_cusps(jd_ut, lat, lon, SWE_CODES["PORPHYRY"])
    warning = f"Placidus undefined at latitude {lat:.2f}; Porphyry used"
    return Houses(system, "PORPHYRY", cusps, asc, mc, [warning])


def house_of(lon: float, cusps: list[float]) -> int:
    """House 1-12 whose [cusp_i, cusp_i+1) arc contains lon (handles 360 wrap)."""
    for i in range(12):
        start, end = cusps[i], cusps[(i + 1) % 12]
        if norm(lon - start) < norm(end - start):
            return i + 1
    raise ValueError("cusps do not cover the circle")


def bhava_chalit(jd_ut: float, lat: float, lon: float) -> tuple[list[float], list[float]]:
    """Sripati bhavas: (madhya, sandhi). Swiss Ephemeris 'S' cusps are the midpoints of
    consecutive Porphyry cusps, so Porphyry cusps are bhava madhya and 'S' cusps the sandhi
    where each bhava starts. TODO(astro-verify): confirm against JHora Sripati output."""
    madhya, _, _ = ephemeris.house_cusps(jd_ut, lat, lon, SWE_CODES["PORPHYRY"])
    sandhi, _, _ = ephemeris.house_cusps(jd_ut, lat, lon, SWE_CODES["SRIPATI"])
    return madhya, sandhi
