"""Vimshottari dasha: 120-year cycle starting from the Moon's nakshatra lord.

Every level (Maha, Antar, Pratyantar) splits its parent in the 9-lord order starting from
the parent's own lord, each lord taking years/120 of the parent.
"""

from dataclasses import dataclass, field

from app.core.nakshatra import LORDS, fraction_elapsed, lord, nakshatra

YEARS = {
    "KETU": 7, "VENUS": 20, "SUN": 6, "MOON": 10, "MARS": 7,
    "RAHU": 18, "JUPITER": 16, "SATURN": 19, "MERCURY": 17,
}  # fmt: skip
TOTAL_YEARS = 120


@dataclass
class Period:
    lord: str
    start_jd: float
    end_jd: float
    sub: list["Period"] = field(default_factory=list)


def _split(first: str, start_jd: float, length_days: float, depth: int) -> list[Period]:
    i = LORDS.index(first)
    out, t = [], start_jd
    for k in range(9):
        lord_k = LORDS[(i + k) % 9]
        days = length_days * YEARS[lord_k] / TOTAL_YEARS
        sub = _split(lord_k, t, days, depth - 1) if depth > 1 else []
        out.append(Period(lord_k, t, t + days, sub))
        t += days
    return out


def vimshottari(
    moon_lon: float, birth_jd: float, year_days: float, depth: int = 3
) -> tuple[list[Period], float]:
    """Mahadashas (with Antar and Pratyantar down to `depth`) and the balance in years of
    the first Mahadasha at birth. The first Mahadasha starts before birth."""
    first = lord(nakshatra(moon_lon))
    elapsed = fraction_elapsed(moon_lon)
    start = birth_jd - elapsed * YEARS[first] * year_days
    balance_years = (1 - elapsed) * YEARS[first]
    return _split(first, start, TOTAL_YEARS * year_days, depth), balance_years
