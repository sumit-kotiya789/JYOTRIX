"""Panchang for one Hindu day (sunrise to next sunrise) at a place.

Elements are angles that only ever increase (the Moon is never retrograde and always faster
than the Sun), so each boundary is found with Newton steps on the angle and its speed:
- Tithi: Moon - Sun elongation in 30 parts of 12 deg (1-15 Shukla, 16-30 Krishna paksha)
- Karana: elongation in 60 parts of 6 deg
- Nakshatra: sidereal Moon in 27 parts
- Yoga: sidereal Sun + Moon in 27 parts
Day periods (spec A30): Rahu Kaal, Yamaganda and Gulika are one of the 8 equal parts of
sunrise..sunset chosen by weekday; Abhijit is the 8th of 15 equal day muhurtas.
"""

import math
from collections.abc import Callable
from dataclasses import dataclass

from app.core import ephemeris

# Angle (deg) and its rate (deg/day) at a Julian day.
Angle = Callable[[float], tuple[float, float]]

KARANA_TYPES = (
    "BAVA", "BALAVA", "KAULAVA", "TAITILA", "GARA", "VANIJA", "VISHTI",
    "SHAKUNI", "CHATUSHPADA", "NAGA", "KIMSTUGHNA",
)  # fmt: skip

# 1-based part of the 8 day parts, indexed by vara (1 = Sunday .. 7 = Saturday).
# TODO(astro-verify): commonly published weekday tables and the 8th-of-15 Abhijit rule;
# confirm against JHora Panchang golden cases (tests/golden/panchang/).
RAHU_KAAL_PART = {1: 8, 2: 2, 3: 7, 4: 5, 5: 6, 6: 4, 7: 3}
YAMAGANDA_PART = {1: 5, 2: 4, 3: 3, 4: 2, 5: 1, 6: 7, 7: 6}
GULIKA_PART = {1: 7, 2: 6, 3: 5, 4: 4, 5: 3, 6: 2, 7: 1}


class NoSunrise(ValueError):
    """Polar day or night: the Hindu day is undefined."""


@dataclass(frozen=True)
class Span:
    number: int  # 1-based element number
    start_jd: float
    end_jd: float


def karana_type(number: int) -> int:
    """Karana 1..60 within the lunar month -> index into KARANA_TYPES + 1. The first half of
    Shukla Pratipada is Kimstughna, then the 7 movable karanas repeat 8 times, then Shakuni,
    Chatushpada, Naga close the month."""
    if number == 1:
        return 11
    if number <= 57:
        return (number - 2) % 7 + 1
    return number - 57 + 7


def _elongation(jd: float) -> tuple[float, float]:
    sun, moon = ephemeris.body(jd, "SUN"), ephemeris.body(jd, "MOON")
    return (moon.longitude - sun.longitude) % 360.0, moon.speed - sun.speed


def _moon(jd: float) -> tuple[float, float]:
    moon = ephemeris.body(jd, "MOON")
    return moon.longitude, moon.speed


def _sun_plus_moon(jd: float) -> tuple[float, float]:
    sun, moon = ephemeris.body(jd, "SUN"), ephemeris.body(jd, "MOON")
    return (sun.longitude + moon.longitude) % 360.0, sun.speed + moon.speed


def crossing(angle: Angle, jd: float, target: float) -> float:
    """Julian day nearest `jd` at which `angle` equals `target` (deg)."""
    for _ in range(60):
        value, rate = angle(jd)
        diff = (target - value + 180.0) % 360.0 - 180.0
        if abs(diff) < 1e-7:  # ~0.01 s for the Moon
            return jd
        jd += diff / rate
    raise ephemeris.EphemerisError(f"no convergence finding angle {target:.4f}")


def spans(angle: Angle, parts: int, jd_start: float, jd_end: float) -> list[Span]:
    """Every element of `parts` equal divisions of the circle that is current at some time in
    [jd_start, jd_end), with exact start and end."""
    width = 360.0 / parts
    value, _ = angle(jd_start)
    index = math.floor(value * parts / 360.0) % parts  # multiply first: see nakshatra.py
    start = crossing(angle, jd_start, index * width)
    out: list[Span] = []
    while start < jd_end:
        end = crossing(angle, start, (index + 1) * width % 360)
        out.append(Span(index + 1, start, end))
        start, index = end, (index + 1) % parts
    return out


def _part(sunrise: float, sunset: float, part: int, parts: int) -> tuple[float, float]:
    length = (sunset - sunrise) / parts
    return sunrise + (part - 1) * length, sunrise + part * length


@dataclass(frozen=True)
class Panchang:
    sunrise: float
    sunset: float
    next_sunrise: float
    moonrise: float | None
    moonset: float | None
    tithi: list[Span]
    nakshatra: list[Span]
    yoga: list[Span]
    karana: list[Span]
    rahu_kaal: tuple[float, float]
    yamaganda: tuple[float, float]
    gulika_kaal: tuple[float, float]
    abhijit: tuple[float, float]


def compute(
    local_midnight_jd: float, next_midnight_jd: float, lat: float, lon: float, vara: int,
    sunrise_mode: str,
) -> Panchang:  # fmt: skip
    """Call inside `ephemeris.sidereal()`. `vara` 1 = Sunday .. 7 = Saturday of the local date."""

    def rise(jd: float, name: str = "SUN") -> float | None:
        return ephemeris.rise_set(jd, lat, lon, name, "RISE", sunrise_mode)

    def set_(jd: float, name: str = "SUN") -> float | None:
        return ephemeris.rise_set(jd, lat, lon, name, "SET", sunrise_mode)

    sunrise = rise(local_midnight_jd)
    sunset = set_(sunrise) if sunrise is not None else None
    next_sunrise = rise(sunrise + 0.5) if sunrise is not None else None
    if sunrise is None or sunset is None or next_sunrise is None:
        raise NoSunrise(f"no sunrise or sunset at latitude {lat:.2f} on this date")
    if sunrise >= next_midnight_jd:
        raise NoSunrise(f"the sun does not rise on this local date at latitude {lat:.2f}")

    moonrise = rise(local_midnight_jd, "MOON")
    moonset = set_(local_midnight_jd, "MOON")
    abhijit_muhurta = 8
    return Panchang(
        sunrise=sunrise,
        sunset=sunset,
        next_sunrise=next_sunrise,
        moonrise=moonrise if moonrise is not None and moonrise < next_midnight_jd else None,
        moonset=moonset if moonset is not None and moonset < next_midnight_jd else None,
        tithi=spans(_elongation, 30, sunrise, next_sunrise),
        nakshatra=spans(_moon, 27, sunrise, next_sunrise),
        yoga=spans(_sun_plus_moon, 27, sunrise, next_sunrise),
        karana=spans(_elongation, 60, sunrise, next_sunrise),
        rahu_kaal=_part(sunrise, sunset, RAHU_KAAL_PART[vara], 8),
        yamaganda=_part(sunrise, sunset, YAMAGANDA_PART[vara], 8),
        gulika_kaal=_part(sunrise, sunset, GULIKA_PART[vara], 8),
        abhijit=_part(sunrise, sunset, abhijit_muhurta, 15),
    )
