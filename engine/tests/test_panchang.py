"""/v1/panchang: internal identities and cross-checks against Swiss Ephemeris itself.
No hand-entered expected times (those come from golden data, tests/golden/panchang/)."""

import itertools
from datetime import date, datetime
from typing import Any

import pytest
import swisseph as swe
from fastapi.testclient import TestClient

from app.core import ephemeris, panchang
from app.main import app

DELHI = {"lat": 28.6139, "lon": 77.2090}
IST = 19800


@pytest.fixture(scope="module")
def client() -> Any:
    with TestClient(app) as c:
        yield c


def get(client: TestClient, day: str = "2026-12-02", offset: int = IST, **kw: Any) -> Any:
    config = kw.pop("config", {})
    body = {"date": day, "utc_offset_seconds": offset, **(kw or DELHI), "config": config}
    res = client.post("/v1/panchang", json=body)
    assert res.status_code == 200, res.text
    return res.json()


def t(s: str) -> datetime:
    return datetime.fromisoformat(s)


def jd(s: str) -> float:
    return ephemeris.julian_day_ut(t(s))


def sun_moon(when: str) -> tuple[float, float]:
    with ephemeris.sidereal("LAHIRI"):
        j = jd(when)
        return ephemeris.body(j, "SUN").longitude, ephemeris.body(j, "MOON").longitude


def off(a: float, b: float) -> float:
    d = (a - b) % 360
    return min(d, 360 - d)


def test_karana_types_follow_the_month_cycle() -> None:
    types = [panchang.karana_type(n) for n in range(1, 61)]
    assert types[0] == 11  # Kimstughna
    assert types[57:] == [8, 9, 10]  # Shakuni, Chatushpada, Naga
    assert types[1:57] == [1, 2, 3, 4, 5, 6, 7] * 8
    assert types.count(7) == 8  # Vishti (Bhadra) 8 times a month


def test_day_order_and_vara(client: TestClient) -> None:
    p = get(client)
    assert t(p["sunrise"]) < t(p["sunset"]) < t(p["next_sunrise"])
    assert p["vara"] == date(2026, 12, 2).isoweekday() % 7 + 1
    local_midnight = datetime.fromisoformat("2026-12-01T18:30:00+00:00")
    assert local_midnight < t(p["sunrise"])
    for key in ("moonrise", "moonset"):
        if p[key]:
            assert 0 <= (t(p[key]) - local_midnight).total_seconds() < 86400


@pytest.mark.parametrize("key", ["tithi", "nakshatra", "yoga", "karana"])
def test_elements_cover_the_day_contiguously(client: TestClient, key: str) -> None:
    p = get(client)
    spans = p[key]
    assert t(spans[0]["start"]) <= t(p["sunrise"]) < t(spans[0]["end"])
    assert t(spans[-1]["start"]) < t(p["next_sunrise"]) <= t(spans[-1]["end"])
    for a, b in itertools.pairwise(spans):
        assert a["end"] == b["start"]
        assert t(a["start"]) < t(a["end"])


def test_boundaries_sit_on_the_element_angles(client: TestClient) -> None:
    p = get(client)
    width = {"tithi": 12.0, "karana": 6.0, "nakshatra": 360 / 27, "yoga": 360 / 27}
    for key, w in width.items():
        for span in p[key]:
            sun, moon = sun_moon(span["end"])
            angle = {
                "tithi": moon - sun, "karana": moon - sun, "nakshatra": moon, "yoga": sun + moon,
            }[key]  # fmt: skip
            assert off(angle, span["number"] * w) < 1e-4, (key, span)


def test_element_numbers_match_the_angles_at_sunrise(client: TestClient) -> None:
    p = get(client)
    sun, moon = sun_moon(p["sunrise"])
    assert p["tithi"][0]["number"] == int(((moon - sun) % 360) // 12) + 1
    assert p["karana"][0]["number"] == int(((moon - sun) % 360) // 6) + 1
    assert p["nakshatra"][0]["number"] == int(moon % 360 * 27 // 360) + 1
    assert p["yoga"][0]["number"] == int((sun + moon) % 360 * 27 // 360) + 1


def test_sunrise_agrees_with_swiss_ephemeris(client: TestClient) -> None:
    p = get(client)
    start = jd("2026-12-01T18:30:00+00:00")
    _, tret = swe.rise_trans(
        start, swe.SUN, swe.CALC_RISE, (DELHI["lon"], DELHI["lat"], 0.0), 0.0, 0.0,
        swe.FLG_SWIEPH,
    )  # fmt: skip
    assert abs(jd(p["sunrise"]) - tret[0]) * 86400 < 0.01


def test_sunrise_definition_changes_sunrise(client: TestClient) -> None:
    limb = get(client)["sunrise"]
    centre = get(client, config={"sunrise": "CENTER_NO_REFRACTION"})["sunrise"]
    assert t(limb) < t(centre)  # upper limb with refraction appears first


def test_day_periods(client: TestClient) -> None:
    p = get(client)
    rise, set_ = jd(p["sunrise"]), jd(p["sunset"])
    eighth = (set_ - rise) / 8
    for key, parts in (
        ("rahu_kaal", panchang.RAHU_KAAL_PART),
        ("yamaganda", panchang.YAMAGANDA_PART),
        ("gulika_kaal", panchang.GULIKA_PART),
    ):
        part = parts[p["vara"]]
        assert jd(p[key]["start"]) == pytest.approx(rise + (part - 1) * eighth, abs=1e-6)
        assert jd(p[key]["end"]) == pytest.approx(rise + part * eighth, abs=1e-6)
    abhijit = p["abhijit"]
    mid = (jd(abhijit["start"]) + jd(abhijit["end"])) / 2
    assert mid == pytest.approx((rise + set_) / 2, abs=1e-6)  # 8th of 15 is the middle one
    assert jd(abhijit["end"]) - jd(abhijit["start"]) == pytest.approx((set_ - rise) / 15)


def test_period_tables_use_each_part_once_per_week() -> None:
    for table in (panchang.RAHU_KAAL_PART, panchang.YAMAGANDA_PART, panchang.GULIKA_PART):
        assert sorted(table) == list(range(1, 8))
        assert len(set(table.values())) == 7


def test_southern_hemisphere_and_negative_offset(client: TestClient) -> None:
    p = get(client, "2026-06-21", -3 * 3600, lat=-34.6, lon=-58.4)  # Buenos Aires
    assert t(p["sunrise"]) < t(p["sunset"])
    assert p["vara"] == date(2026, 6, 21).isoweekday() % 7 + 1


def test_polar_night_is_rejected(client: TestClient) -> None:
    body = {"date": "2026-12-21", "utc_offset_seconds": 3600, "lat": 78.2, "lon": 15.6}
    res = client.post("/v1/panchang", json=body)
    assert res.status_code == 422
    assert "sunrise" in res.json()["detail"]


@pytest.mark.parametrize(
    "body",
    [
        {"date": "2026-12-02", "utc_offset_seconds": 15 * 3600, **DELHI},
        {"date": "1100-01-01", "utc_offset_seconds": 0, **DELHI},
        {"date": "2026-12-02", "utc_offset_seconds": 0, "lat": 91, "lon": 0},
    ],
)
def test_invalid_requests(client: TestClient, body: dict[str, Any]) -> None:
    assert client.post("/v1/panchang", json=body).status_code == 422
