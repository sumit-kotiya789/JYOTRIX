"""Manglik (Kuja) dosha, spec A27.

Mars is counted by sign from each reference point (Lagna, Moon, Venus): house = signs from
the reference sign to Mars' sign, inclusive. The house set is a user setting.
Severity: 0 references with dosha -> NONE, 1 -> LOW, 2-3 -> HIGH; Mars in own sign (Aries,
Scorpio) or exalted (Capricorn) lowers it one step ("reduced").
TODO(astro-verify): reference points, counting by sign, severity steps and the dignity
reduction are the owner's chosen draft rules; confirm against JHora or a Pandit.
"""

from dataclasses import dataclass

from app.core.nakshatra import sign

HOUSE_SETS = {
    "STANDARD": frozenset({1, 2, 4, 7, 8, 12}),  # default
    "NARROW": frozenset({1, 4, 7, 8, 12}),
}
MARS_DIGNITY = {1: "OWN", 8: "OWN", 10: "EXALTED"}
SEVERITY = ("NONE", "LOW", "HIGH")


@dataclass(frozen=True)
class Reference:
    reference: str  # LAGNA | MOON | VENUS
    house: int  # Mars' house counted from the reference sign
    dosha: bool


@dataclass(frozen=True)
class Manglik:
    references: list[Reference]
    mars_sign: int
    mars_dignity: str | None
    raw_severity: str
    severity: str
    reduced: bool


def house_from(ref_lon: float, lon: float) -> int:
    return (sign(lon) - sign(ref_lon)) % 12 + 1


def manglik(mars_lon: float, refs: dict[str, float], house_set: str) -> Manglik:
    """`refs` maps LAGNA/MOON/VENUS to longitudes; leave LAGNA out when birth time is unknown."""
    houses = HOUSE_SETS[house_set]
    references = []
    for name, lon in refs.items():
        h = house_from(lon, mars_lon)
        references.append(Reference(name, h, h in houses))
    count = sum(r.dosha for r in references)
    raw = min(count, 2)
    dignity = MARS_DIGNITY.get(sign(mars_lon))
    reduced = raw > 0 and dignity is not None
    return Manglik(
        references=references,
        mars_sign=sign(mars_lon),
        mars_dignity=dignity,
        raw_severity=SEVERITY[raw],
        severity=SEVERITY[raw - 1 if reduced else raw],
        reduced=reduced,
    )
