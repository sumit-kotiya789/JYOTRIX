"""Golden tests against Jagannatha Hora reference charts (format: docs/GOLDEN_DATA.md).

Tolerances (spec section 8): longitudes +-1 arc-minute, dasha start dates +-1 day.
Skipped until the owner adds tests/golden/*.json (files starting with "_" are templates).
"""

import copy
import json
import re
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app

GOLDEN_DIR = Path(__file__).parent / "golden"
CASES = sorted(p for p in GOLDEN_DIR.glob("*.json") if not p.name.startswith("_"))
ARCMIN = 1 / 60

SIGN_ABBR = ["Ar", "Ta", "Ge", "Cn", "Le", "Vi", "Li", "Sc", "Sg", "Cp", "Aq", "Pi"]
LON_RE = re.compile(r"""^\s*(\d+)\s*([A-Za-z]{2})\s*(\d+)\s*'\s*([\d.]+)\s*"?\s*$""")
COORD_RE = re.compile(r"""^\s*(\d+)\s*([NSEW])\s*(\d+)\s*'\s*([\d.]+)?\s*"?\s*$""", re.I)
OFFSET_RE = re.compile(r"^([+-])(\d{1,2}):(\d{2})(?::(\d{2}))?$")


def parse_longitude(text: str | float) -> float:
    """JHora style `16 Ge 20' 21.84"` (degrees within sign) or decimal degrees 0-360."""
    if isinstance(text, int | float):
        return float(text)
    m = LON_RE.match(text)
    if not m:
        raise ValueError(f"unrecognised longitude: {text!r}")
    deg, abbr, mins, secs = m.groups()
    sign_index = [a.lower() for a in SIGN_ABBR].index(abbr.lower())
    return sign_index * 30 + int(deg) + int(mins) / 60 + float(secs) / 3600


def format_longitude(lon: float) -> str:
    """Inverse of parse_longitude, JHora style."""
    s, rest = divmod(lon % 360, 30)
    d = int(rest)
    m = int((rest - d) * 60)
    sec = ((rest - d) * 60 - m) * 60
    return f"{d} {SIGN_ABBR[int(s)]} {m}' {sec:.2f}\""


def parse_coordinate(text: str | float) -> float:
    """`28 N 36' 50"` / `77 E 12' 32"` or signed decimal degrees."""
    if isinstance(text, int | float):
        return float(text)
    m = COORD_RE.match(text)
    if not m:
        raise ValueError(f"unrecognised coordinate: {text!r}")
    deg, hemi, mins, secs = m.groups()
    value = int(deg) + int(mins) / 60 + float(secs or 0) / 3600
    return -value if hemi.upper() in "SW" else value


def utc_from_local(date_local: str, time_local: str, utc_offset: str) -> datetime:
    m = OFFSET_RE.match(utc_offset)
    if not m:
        raise ValueError(f"unrecognised utc_offset: {utc_offset!r}")
    sign, h, mi, s = m.groups()
    offset = timedelta(hours=int(h), minutes=int(mi), seconds=int(s or 0))
    local = datetime.fromisoformat(f"{date_local}T{time_local}")
    return local - offset if sign == "+" else local + offset


def arc(a: float, b: float) -> float:
    d = (a - b) % 360
    return min(d, 360 - d)


def run(client: TestClient, case: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    birth = case["birth"]
    utc = utc_from_local(birth["date_local"], birth["time_local"], birth["utc_offset"])
    body = {
        "datetime_utc": utc.isoformat() + "Z",
        "lat": parse_coordinate(birth["lat"]),
        "lon": parse_coordinate(birth["lon"]),
        "config": case["config"],
    }
    chart = client.post("/v1/chart", json=body)
    dasha = client.post("/v1/dasha/vimshottari", json=body)
    assert chart.status_code == dasha.status_code == 200, chart.text + dasha.text
    return chart.json(), dasha.json()


def compare(case: dict[str, Any], chart: dict[str, Any], dasha: dict[str, Any]) -> list[str]:
    expected, errors = case["expected"], []
    if "ascendant" in expected:
        got, want = chart["ascendant"]["longitude"], parse_longitude(expected["ascendant"])
        if arc(got, want) > ARCMIN:
            errors.append(f"ascendant: got {got:.5f}, want {want:.5f}")
    grahas = {g["name"]: g["longitude"] for g in chart["grahas"]}
    for name, text in expected.get("grahas", {}).items():
        want = parse_longitude(text)
        if arc(grahas[name], want) > ARCMIN:
            errors.append(f"{name}: got {grahas[name]:.5f}, want {want:.5f}")
    for key in ("bhava_madhya", "bhava_sandhi"):
        for i, text in enumerate(expected.get(key, [])):
            got = chart["bhava_chalit"][key.removeprefix("bhava_")][i]
            if arc(got, parse_longitude(text)) > ARCMIN:
                errors.append(f"{key}[{i + 1}]: got {got:.5f}, want {text}")
    for row in expected.get("vimshottari", []):
        md = next(m for m in dasha["mahadashas"] if m["lord"] == row["md"])
        period = next(a for a in md["sub"] if a["lord"] == row["ad"]) if row.get("ad") else md
        got_date = datetime.fromisoformat(period["start"]).date()
        if abs((got_date - date.fromisoformat(row["start"])).days) > 1:
            errors.append(
                f"dasha {row['md']}/{row.get('ad', '-')}: got {got_date}, want {row['start']}"
            )
    return errors


@pytest.fixture(scope="module")
def client() -> Any:
    with TestClient(app) as c:
        yield c


@pytest.mark.skipif(
    not CASES, reason="no golden data yet: add tests/golden/*.json (docs/GOLDEN_DATA.md)"
)
@pytest.mark.parametrize("path", CASES, ids=[p.stem for p in CASES])
def test_golden(client: TestClient, path: Path) -> None:
    case = json.loads(path.read_text(encoding="utf-8"))
    errors = compare(case, *run(client, case))
    assert not errors, "\n".join(errors)


# ---- harness self-checks (format and plumbing only; not astrological reference values) ----


def test_parsers_on_format_examples() -> None:
    assert parse_longitude("0 Ar 0' 0\"") == 0
    assert parse_longitude("1 Ta 30' 0\"") == pytest.approx(31.5)
    assert parse_longitude("29 Pi 59' 60\"") == pytest.approx(360)
    assert parse_longitude(format_longitude(123.456789)) == pytest.approx(123.456789, abs=1e-5)
    assert parse_coordinate("10 S 30' 0\"") == pytest.approx(-10.5)
    assert parse_coordinate("10 E 0'") == 10
    assert utc_from_local("2000-01-02", "05:30:00", "+05:30") == datetime(2000, 1, 2, 0, 0)
    assert utc_from_local("2000-01-01", "20:00:00", "-05:00") == datetime(2000, 1, 2, 1, 0)
    assert utc_from_local("1900-01-01", "05:21:10", "+05:21:10") == datetime(1900, 1, 1, 0, 0)


def test_template_parses() -> None:
    template = json.loads((GOLDEN_DIR / "_TEMPLATE.json").read_text(encoding="utf-8"))
    assert {"id", "source", "jhora_settings", "birth", "config", "expected"} <= template.keys()


def test_harness_detects_errors_with_engine_derived_case(client: TestClient) -> None:
    """Round trip: a case built from the engine's own output must pass, and a 2-arcminute or
    2-day change must be reported. Proves the plumbing, says nothing about accuracy."""
    case: dict[str, Any] = {
        "birth": {
            "date_local": "2000-01-01",
            "time_local": "17:30:00",
            "utc_offset": "+05:30",
            "lat": "28 N 36' 50\"",
            "lon": "77 E 12' 32\"",
        },
        "config": {"preset": "PARASHARI"},
        "expected": {},
    }
    chart, dasha = run(client, case)
    case["expected"] = {
        "ascendant": format_longitude(chart["ascendant"]["longitude"]),
        "grahas": {g["name"]: format_longitude(g["longitude"]) for g in chart["grahas"]},
        "bhava_madhya": [format_longitude(x) for x in chart["bhava_chalit"]["madhya"]],
        "bhava_sandhi": [format_longitude(x) for x in chart["bhava_chalit"]["sandhi"]],
        "vimshottari": [{"md": m["lord"], "start": m["start"][:10]} for m in dasha["mahadashas"]]
        + [
            {"md": dasha["mahadashas"][1]["lord"], "ad": a["lord"], "start": a["start"][:10]}
            for a in dasha["mahadashas"][1]["sub"]
        ],
    }
    assert compare(case, chart, dasha) == []

    bad = copy.deepcopy(case)
    bad["expected"]["grahas"]["MOON"] = format_longitude(chart["grahas"][1]["longitude"] + 2 / 60)
    later = date.fromisoformat(case["expected"]["vimshottari"][2]["start"]) + timedelta(days=2)
    bad["expected"]["vimshottari"][2]["start"] = later.isoformat()
    errors = compare(bad, chart, dasha)
    assert len(errors) == 2 and errors[0].startswith("MOON") and errors[1].startswith("dasha")
