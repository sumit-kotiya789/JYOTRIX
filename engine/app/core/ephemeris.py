"""Swiss Ephemeris wrapper. Real .se1 files only, never the Moshier fallback.

Swiss Ephemeris silently falls back to Moshier when a file is missing or a date is out of
range, so every body calculation checks `retflag & swe.FLG_SWIEPH` and raises otherwise.
"""

import hashlib
import os
import threading
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

import swisseph as swe

from app.ephe_manifest import FILES

EPHE_PATH = Path(os.environ.get("JYOTRIX_EPHE_PATH", Path(__file__).resolve().parents[2] / "ephe"))

FLAGS = swe.FLG_SWIEPH | swe.FLG_SIDEREAL | swe.FLG_SPEED

AYANAMSHA_MODES = {
    "LAHIRI": swe.SIDM_LAHIRI,
    "LAHIRI_1940": swe.SIDM_LAHIRI_1940,
    "LAHIRI_VP285": swe.SIDM_LAHIRI_VP285,
    "LAHIRI_ICRC": swe.SIDM_LAHIRI_ICRC,
    "KP": swe.SIDM_KRISHNAMURTI,
    "KP_VP291": swe.SIDM_KRISHNAMURTI_VP291,
    "RAMAN": swe.SIDM_RAMAN,
    "TRUE_CHITRAPAKSHA": swe.SIDM_TRUE_CITRA,
    "YUKTESHWAR": swe.SIDM_YUKTESHWAR,
    "FAGAN_BRADLEY": swe.SIDM_FAGAN_BRADLEY,
}

PLANET_IDS = {
    "SUN": swe.SUN,
    "MOON": swe.MOON,
    "MARS": swe.MARS,
    "MERCURY": swe.MERCURY,
    "JUPITER": swe.JUPITER,
    "VENUS": swe.VENUS,
    "SATURN": swe.SATURN,
}
NODE_IDS = {"MEAN": swe.MEAN_NODE, "TRUE": swe.TRUE_NODE}

# pyswisseph state (ephe path, sidereal mode) is thread-local: FastAPI's worker threads start
# without the ephe path and would silently use Moshier. Each thread initialises itself once.
# The lock additionally serialises calls in case a build shares state across threads.
_LOCK = threading.Lock()
_thread = threading.local()


class EphemerisError(RuntimeError):
    pass


@dataclass(frozen=True)
class Body:
    longitude: float  # sidereal, degrees [0, 360)
    latitude: float
    speed: float  # degrees/day in longitude


def init() -> None:
    swe.set_ephe_path(str(EPHE_PATH))


def file_problems(path: Path | None = None) -> list[str]:
    """Missing or checksum-mismatched ephemeris files. Empty list means usable."""
    path = path or EPHE_PATH
    problems = []
    for name, digest in FILES.items():
        file = path / name
        if not file.is_file():
            problems.append(f"{name}: missing")
        elif hashlib.sha256(file.read_bytes()).hexdigest() != digest:
            problems.append(f"{name}: checksum mismatch")
    return problems


def julian_day_ut(dt: datetime) -> float:
    dt = dt.astimezone(UTC)
    sec = dt.second + dt.microsecond / 1e6
    _, jd_ut = swe.utc_to_jd(dt.year, dt.month, dt.day, dt.hour, dt.minute, sec, swe.GREG_CAL)
    return float(jd_ut)


def jd_to_datetime(jd_ut: float) -> datetime:
    y, m, d, h, mi, s = swe.jdut1_to_utc(jd_ut, swe.GREG_CAL)
    whole = int(s)
    return datetime(y, m, d, h, mi, whole, round((s - whole) * 1e6) % 1_000_000, tzinfo=UTC)


@contextmanager
def sidereal(ayanamsha: str) -> Iterator[None]:
    """Hold the global lock with the given sidereal mode set."""
    with _LOCK:
        if getattr(_thread, "ephe_path", None) != EPHE_PATH:
            swe.set_ephe_path(str(EPHE_PATH))
            _thread.ephe_path = EPHE_PATH
        swe.set_sid_mode(AYANAMSHA_MODES[ayanamsha], 0, 0)
        yield


def _calc(jd_ut: float, body_id: int, name: str) -> Body:
    xx, retflag = swe.calc_ut(jd_ut, body_id, FLAGS)
    if not retflag & swe.FLG_SWIEPH:
        raise EphemerisError(
            f"{name}: Swiss Ephemeris data not used (missing file or date out of range)"
        )
    return Body(longitude=xx[0] % 360.0, latitude=xx[1], speed=xx[3])


def grahas(jd_ut: float, node_type: str) -> dict[str, Body]:
    """Sun..Saturn, Rahu, Ketu. Call inside `sidereal()`. Ketu = Rahu + 180 deg."""
    out = {name: _calc(jd_ut, pid, name) for name, pid in PLANET_IDS.items()}
    rahu = _calc(jd_ut, NODE_IDS[node_type], "RAHU")
    out["RAHU"] = rahu
    out["KETU"] = Body((rahu.longitude + 180.0) % 360.0, -rahu.latitude, rahu.speed)
    return out


def ayanamsha_value(jd_ut: float) -> float:
    """Call inside `sidereal()`."""
    retflag, value = swe.get_ayanamsa_ex_ut(jd_ut, swe.FLG_SWIEPH)
    if not retflag & swe.FLG_SWIEPH:
        raise EphemerisError("ayanamsha: Swiss Ephemeris data not used")
    return float(value)


def true_obliquity(jd_ut: float) -> float:
    xx, _ = swe.calc_ut(jd_ut, swe.ECL_NUT, 0)
    return float(xx[0])


def house_cusps(
    jd_ut: float, lat: float, lon: float, code: bytes
) -> tuple[list[float], float, float]:
    """Sidereal cusps 1-12, ascendant, MC. Call inside `sidereal()`.
    Raises swe.Error when the system is undefined (Placidus near the poles)."""
    cusps, ascmc = swe.houses_ex(jd_ut, lat, lon, code, swe.FLG_SWIEPH | swe.FLG_SIDEREAL)
    return [c % 360.0 for c in cusps[:12]], ascmc[0] % 360.0, ascmc[1] % 360.0


def body(jd_ut: float, name: str) -> Body:
    """One of Sun..Saturn. Call inside `sidereal()`."""
    return _calc(jd_ut, PLANET_IDS[name], name)


# Rise/set flags for the configurable Hindu sunrise definition (used by Panchang, M3).
SUNRISE_FLAGS = {
    "UPPER_LIMB_REFRACTION": 0,
    "UPPER_LIMB_NO_REFRACTION": swe.BIT_NO_REFRACTION,
    "CENTER_REFRACTION": swe.BIT_DISC_CENTER,
    "CENTER_NO_REFRACTION": swe.BIT_DISC_CENTER | swe.BIT_NO_REFRACTION,
}


def rise_set(
    jd_ut: float, lat: float, lon: float, name: str, event: str, sunrise: str
) -> float | None:
    """First rising (`event="RISE"`) or setting (`"SET"`) of Sun/Moon after jd_ut, or None when
    the body stays above/below the horizon (polar day/night). Call inside `sidereal()`.
    Pressure 0 lets Swiss Ephemeris use its standard atmosphere."""
    rsmi = (swe.CALC_RISE if event == "RISE" else swe.CALC_SET) | SUNRISE_FLAGS[sunrise]
    res, tret = swe.rise_trans(
        jd_ut, PLANET_IDS[name], rsmi, (lon, lat, 0.0), 0.0, 0.0, swe.FLG_SWIEPH
    )
    return None if res == -2 else float(tret[0])
