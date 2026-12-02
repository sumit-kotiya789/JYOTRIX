"""Golden tests for Panchang and matching against Jagannatha Hora (docs/GOLDEN_DATA.md §7-8).

Panchang times: +-1 minute. Matching: raw koota points and porutham results exactly.
Skipped until the owner adds tests/golden/{panchang,matching}/*.json ("_" files are templates).
"""

import json
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.core.panchang import KARANA_TYPES
from app.main import app
from tests.test_golden import OFFSET_RE, parse_coordinate, utc_from_local

GOLDEN = Path(__file__).parent / "golden"
PANCHANG = sorted(p for p in (GOLDEN / "panchang").glob("*.json") if not p.name.startswith("_"))
MATCHING = sorted(p for p in (GOLDEN / "matching").glob("*.json") if not p.name.startswith("_"))
MINUTE = timedelta(minutes=1)
VARAS = ("SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY")


@pytest.fixture(scope="module")
def client() -> Any:
    with TestClient(app) as c:
        yield c


def offset_seconds(text: str) -> int:
    m = OFFSET_RE.match(text)
    if not m:
        raise ValueError(f"unrecognised utc_offset: {text!r}")
    sign, h, mi, s = m.groups()
    total = int(h) * 3600 + int(mi) * 60 + int(s or 0)
    return total if sign == "+" else -total


def to_local(iso_utc: str, offset: int) -> datetime:
    return datetime.fromisoformat(iso_utc).replace(tzinfo=None) + timedelta(seconds=offset)


def compare_panchang(case: dict[str, Any], got: dict[str, Any]) -> list[str]:
    offset = offset_seconds(case["place"]["utc_offset"])
    day = case["date_local"]
    exp, errors = case["expected"], []

    def check(label: str, got_iso: str, want_local: str) -> None:
        want = datetime.fromisoformat(want_local if " " in want_local else f"{day} {want_local}")
        have = to_local(got_iso, offset)
        if abs(have - want) > MINUTE:
            errors.append(f"{label}: got {have:%Y-%m-%d %H:%M:%S}, want {want_local}")

    for key in ("sunrise", "sunset"):
        if key in exp:
            check(key, got[key], exp[key])
    if "vara" in exp and VARAS[got["vara"] - 1] != exp["vara"].upper():
        errors.append(f"vara: got {VARAS[got['vara'] - 1]}, want {exp['vara']}")
    for key in ("tithi", "nakshatra", "yoga", "karana"):
        for row in exp.get(key, []):
            if key == "karana":
                type_no = KARANA_TYPES.index(row["name"].upper()) + 1
                span = next((s for s in got[key] if s["type"] == type_no), None)
            else:
                span = next((s for s in got[key] if s["number"] == row["number"]), None)
            label = f"{key} {row.get('number', row.get('name'))}"
            if span is None:
                errors.append(f"{label}: not in engine output")
            else:
                check(f"{label} end", span["end"], row["end"])
    return errors


def compare_matching(case: dict[str, Any], got: dict[str, dict[str, Any]]) -> list[str]:
    exp, errors = case["expected"], []
    if "ashtakoota" in exp:
        points = {k["id"]: k["points"] for k in got["ASHTAKOOTA"]["ashtakoota"]["kootas"]}
        for koota, want in exp["ashtakoota"].items():
            if points[koota] != want:
                errors.append(f"{koota}: got {points[koota]}, want {want}")
    if "ashtakoota_total" in exp:
        total = got["ASHTAKOOTA"]["ashtakoota"]["total"]
        if total != exp["ashtakoota_total"]:
            errors.append(f"total: got {total}, want {exp['ashtakoota_total']}")
    if "dashakoota" in exp:
        results = {p["id"]: p["result"] for p in got["DASHAKOOTA"]["dashakoota"]["poruthams"]}
        for porutham, want in exp["dashakoota"].items():
            if results[porutham] != want.upper():
                errors.append(f"{porutham}: got {results[porutham]}, want {want}")
    return errors


def person(p: dict[str, Any]) -> dict[str, Any]:
    utc = utc_from_local(p["date_local"], p["time_local"], p["utc_offset"])
    return {
        "datetime_utc": utc.isoformat() + "Z",
        "lat": parse_coordinate(p["lat"]),
        "lon": parse_coordinate(p["lon"]),
    }


@pytest.mark.skipif(not PANCHANG, reason="no golden Panchang data yet (docs/GOLDEN_DATA.md)")
@pytest.mark.parametrize("path", PANCHANG, ids=[p.stem for p in PANCHANG])
def test_golden_panchang(client: TestClient, path: Path) -> None:
    case = json.loads(path.read_text(encoding="utf-8"))
    place = case["place"]
    body = {
        "date": case["date_local"],
        "utc_offset_seconds": offset_seconds(place["utc_offset"]),
        "lat": parse_coordinate(place["lat"]),
        "lon": parse_coordinate(place["lon"]),
        "config": case["config"],
    }
    res = client.post("/v1/panchang", json=body)
    assert res.status_code == 200, res.text
    errors = compare_panchang(case, res.json())
    assert not errors, "\n".join(errors)


@pytest.mark.skipif(not MATCHING, reason="no golden matching data yet (docs/GOLDEN_DATA.md)")
@pytest.mark.parametrize("path", MATCHING, ids=[p.stem for p in MATCHING])
def test_golden_matching(client: TestClient, path: Path) -> None:
    case = json.loads(path.read_text(encoding="utf-8"))
    got = {}
    for system in ("ASHTAKOOTA", "DASHAKOOTA"):
        body = {
            "groom": person(case["groom"]),
            "bride": person(case["bride"]),
            "config": case["config"],
            "options": {"system": system},
        }
        res = client.post("/v1/matching", json=body)
        assert res.status_code == 200, res.text
        got[system] = res.json()
    errors = compare_matching(case, got)
    assert not errors, "\n".join(errors)


# ---- harness self-checks (plumbing only; not astrological reference values) ----


def test_templates_parse() -> None:
    for kind in ("panchang", "matching"):
        template = json.loads((GOLDEN / kind / "_TEMPLATE.json").read_text(encoding="utf-8"))
        assert {"id", "source", "jhora_settings", "config", "expected"} <= template.keys()
    assert offset_seconds("+05:21:10") == 19270 and offset_seconds("-03:00") == -10800


def test_panchang_harness_detects_errors(client: TestClient) -> None:
    """A case built from the engine's own output passes; a 2-minute shift is reported."""
    body = {"date": "2026-12-02", "utc_offset_seconds": 19800, "lat": 28.6, "lon": 77.2}
    got = client.post("/v1/panchang", json=body).json()

    def local(iso: str) -> str:
        return f"{to_local(iso, 19800):%Y-%m-%d %H:%M:%S}"

    case: dict[str, Any] = {
        "place": {"utc_offset": "+05:30"},
        "date_local": "2026-12-02",
        "expected": {
            "sunrise": local(got["sunrise"])[11:],
            "sunset": local(got["sunset"])[11:],
            "vara": VARAS[got["vara"] - 1],
            "tithi": [{"number": s["number"], "end": local(s["end"])} for s in got["tithi"]],
            "karana": [
                {"name": KARANA_TYPES[s["type"] - 1], "end": local(s["end"])}
                for s in got["karana"][:1]
            ],
        },
    }
    assert compare_panchang(case, got) == []
    late = to_local(got["sunrise"], 19800) + 2 * MINUTE
    case["expected"]["sunrise"] = f"{late:%H:%M:%S}"
    errors = compare_panchang(case, got)
    assert len(errors) == 1 and errors[0].startswith("sunrise")


def test_matching_harness_detects_errors(client: TestClient) -> None:
    groom = {"datetime_utc": "1990-05-10T04:00:00Z", "lat": 28.6, "lon": 77.2}
    bride = {"datetime_utc": "1992-08-20T10:30:00Z", "lat": 19.07, "lon": 72.88}
    got = {
        s: client.post(
            "/v1/matching", json={"groom": groom, "bride": bride, "options": {"system": s}}
        ).json()
        for s in ("ASHTAKOOTA", "DASHAKOOTA")
    }
    kootas = got["ASHTAKOOTA"]["ashtakoota"]["kootas"]
    case: dict[str, Any] = {
        "expected": {
            "ashtakoota": {k["id"]: k["points"] for k in kootas},
            "ashtakoota_total": got["ASHTAKOOTA"]["ashtakoota"]["total"],
            "dashakoota": {
                p["id"]: p["result"] for p in got["DASHAKOOTA"]["dashakoota"]["poruthams"]
            },
        }
    }
    assert compare_matching(case, got) == []
    case["expected"]["ashtakoota"]["NADI"] = 8 - case["expected"]["ashtakoota"]["NADI"]
    errors = compare_matching(case, got)
    assert len(errors) == 1 and errors[0].startswith("NADI")
