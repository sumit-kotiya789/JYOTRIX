"""/v1/chart and /v1/dasha cross-checked against Swiss Ephemeris itself and internal
identities. No hand-entered expected positions (those come from golden data)."""

import itertools
from typing import Any

import pytest
import swisseph as swe
from fastapi.testclient import TestClient

from app.core import ephemeris
from app.core.nakshatra import norm
from app.main import app

DELHI = {"lat": 28.6139, "lon": 77.2090}
WHEN = "2000-01-01T12:00:00Z"


@pytest.fixture(scope="module")
def client() -> Any:
    with TestClient(app) as c:
        yield c


def chart(
    client: TestClient, when: str = WHEN, config: dict[str, Any] | None = None, **place: float
) -> Any:
    body = {"datetime_utc": when, **(place or DELHI), "config": config or {}}
    res = client.post("/v1/chart", json=body)
    assert res.status_code == 200, res.text
    return res.json()


def by_name(c: Any) -> dict[str, Any]:
    return {g["name"]: g for g in c["grahas"]}


def arc(a: float, b: float) -> float:
    d = norm(a - b)
    return min(d, 360 - d)


@pytest.mark.parametrize("node", ["MEAN", "TRUE"])
def test_ketu_opposite_rahu(client: TestClient, node: str) -> None:
    g = by_name(chart(client, config={"node_type": node}))
    assert norm(g["KETU"]["longitude"] - g["RAHU"]["longitude"]) == pytest.approx(180.0, abs=1e-9)
    assert g["KETU"]["latitude"] == pytest.approx(-g["RAHU"]["latitude"])
    assert g["KETU"]["speed"] == g["RAHU"]["speed"]


def test_mean_node_always_retrograde_and_flag_matches_speed(client: TestClient) -> None:
    for g in chart(client)["grahas"]:
        assert g["retrograde"] == (g["speed"] < 0)
    assert by_name(chart(client))["RAHU"]["retrograde"]


def test_true_and_mean_node_differ(client: TestClient) -> None:
    mean = by_name(chart(client, config={"node_type": "MEAN"}))["RAHU"]["longitude"]
    true = by_name(chart(client, config={"node_type": "TRUE"}))["RAHU"]["longitude"]
    assert 0 < arc(mean, true) < 2.5  # true node oscillates around the mean node


@pytest.mark.parametrize(
    ("key", "swe_name"),
    [
        ("LAHIRI", "Lahiri"),
        ("LAHIRI_1940", "Lahiri 1940"),
        ("LAHIRI_VP285", "Lahiri VP285"),
        ("LAHIRI_ICRC", "Lahiri ICRC"),
        ("KP", "Krishnamurti"),
        ("KP_VP291", "Krishnamurti-Senthilathiban"),
        ("RAMAN", "Raman"),
        ("TRUE_CHITRAPAKSHA", "True Citra"),
        ("YUKTESHWAR", "Yukteshwar"),
        ("FAGAN_BRADLEY", "Fagan/Bradley"),
    ],
)
def test_ayanamsha_mapping_matches_swisseph_names(key: str, swe_name: str) -> None:
    assert swe.get_ayanamsa_name(ephemeris.AYANAMSHA_MODES[key]) == swe_name


@pytest.mark.parametrize("ayanamsha", list(ephemeris.AYANAMSHA_MODES))
def test_sidereal_equals_tropical_minus_ayanamsha(client: TestClient, ayanamsha: str) -> None:
    c = chart(client, config={"ayanamsha": ayanamsha, "preset": "CUSTOM"})
    jd = c["julian_day_ut"]
    ephemeris.init()  # pyswisseph state is per thread; this test thread needs the ephe path too
    for name, pid in ephemeris.PLANET_IDS.items():
        tropical, retflag = swe.calc_ut(jd, pid, swe.FLG_SWIEPH)
        assert retflag & swe.FLG_SWIEPH
        sid = by_name(c)[name]["longitude"]
        assert arc(sid, tropical[0] - c["ayanamsha_value"]) < 1e-6


def test_ayanamshas_are_distinct(client: TestClient) -> None:
    values = {
        a: chart(client, config={"ayanamsha": a})["ayanamsha_value"]
        for a in ephemeris.AYANAMSHA_MODES
    }
    assert len({round(v, 6) for v in values.values()}) == len(values)


def test_point_fields_consistent(client: TestClient) -> None:
    c = chart(client)
    for p in [c["ascendant"], *c["grahas"]]:
        assert p["sign"] == int(p["longitude"] // 30) + 1
        assert p["degree_in_sign"] == pytest.approx(p["longitude"] - 30 * (p["sign"] - 1))


def test_whole_sign_houses(client: TestClient) -> None:
    c = chart(client, config={"house_system": "WHOLE_SIGN"})
    asc_sign = c["ascendant"]["sign"]
    assert c["ascendant"]["house"] == 1
    assert c["houses"]["cusps"][0] == (asc_sign - 1) * 30.0
    for g in c["grahas"]:
        assert g["house"] == (g["sign"] - asc_sign) % 12 + 1


@pytest.mark.parametrize("lat", [28.6139, -33.8688, 60.17])  # Delhi, Sydney, Helsinki
def test_placidus_cusps_match_angles(client: TestClient, lat: float) -> None:
    c = chart(client, config={"house_system": "PLACIDUS", "preset": "CUSTOM"}, lat=lat, lon=77.2)
    cusps = c["houses"]["cusps"]
    assert c["houses"]["system_used"] == "PLACIDUS" and not c["warnings"]
    assert arc(cusps[0], c["ascendant"]["longitude"]) < 1e-9
    assert arc(cusps[9], c["houses"]["mc"]) < 1e-9
    assert c["ascendant"]["house"] == 1


@pytest.mark.parametrize("lat", [70.0, -75.0])
def test_placidus_polar_fallback_warns(client: TestClient, lat: float) -> None:
    c = chart(client, config={"house_system": "PLACIDUS"}, lat=lat, lon=20.0)
    assert c["houses"]["system_used"] == "PORPHYRY"
    assert "Placidus" in c["warnings"][0]


def test_sripati_bhava_chalit_geometry(client: TestClient) -> None:
    c = chart(client, config={"preset": "PARASHARI"})
    madhya, sandhi = c["bhava_chalit"]["madhya"], c["bhava_chalit"]["sandhi"]
    assert arc(madhya[0], c["ascendant"]["longitude"]) < 1e-9  # ascendant is the centre of bhava 1
    for i in range(12):
        prev, cur = madhya[i - 1], madhya[i]
        midpoint = norm(prev + norm(cur - prev) / 2)
        assert arc(sandhi[i], midpoint) < 1e-9
    assert all(g["bhava"] is not None for g in c["grahas"])


def test_bhava_chalit_only_when_requested(client: TestClient) -> None:
    c = chart(client, config={"preset": "CUSTOM"})
    assert c["bhava_chalit"] is None
    assert all(g["bhava"] is None for g in c["grahas"])


def test_presets_fill_and_explicit_fields_win(client: TestClient) -> None:
    assert chart(client)["config"]["bhava_chalit"] is True  # default preset PARASHARI
    kp = chart(client, config={"preset": "KP"})["config"]
    assert (kp["ayanamsha"], kp["house_system"]) == ("KP", "PLACIDUS")
    mixed = chart(client, config={"preset": "KP", "ayanamsha": "LAHIRI"})["config"]
    assert (mixed["ayanamsha"], mixed["house_system"]) == ("LAHIRI", "PLACIDUS")


def test_every_config_combination_computes(client: TestClient) -> None:
    for ayan, houses, node in itertools.product(
        ["LAHIRI", "KP"], ["WHOLE_SIGN", "SRIPATI", "PLACIDUS"], ["MEAN", "TRUE"]
    ):
        c = chart(
            client,
            config={
                "preset": "CUSTOM",
                "ayanamsha": ayan,
                "house_system": houses,
                "node_type": node,
            },
        )
        assert all(1 <= g["house"] <= 12 for g in c["grahas"])


def test_deterministic(client: TestClient) -> None:
    assert chart(client) == chart(client)


def test_offset_input_equals_utc_input(client: TestClient) -> None:
    assert chart(client, "2000-01-01T17:30:00+05:30")["grahas"] == chart(client)["grahas"]


def test_across_midnight_moon_moves_forward(client: TestClient) -> None:
    a = by_name(chart(client, "1999-12-31T23:59:59Z"))["MOON"]["longitude"]
    b = by_name(chart(client, "2000-01-01T00:00:00Z"))["MOON"]["longitude"]
    assert 0 < norm(b - a) < 0.01  # one second of lunar motion


@pytest.mark.parametrize(
    "body",
    [
        {"datetime_utc": "1100-01-01T00:00:00Z", **DELHI},  # outside ephemeris files
        {"datetime_utc": "2000-01-01T12:00:00", **DELHI},  # naive datetime
        {"datetime_utc": WHEN, "lat": 91, "lon": 0},
        {"datetime_utc": WHEN, **DELHI, "config": {"dasha_year_days": 365}},
        {"datetime_utc": WHEN, **DELHI, "config": {"ayanamsha": "UNKNOWN"}},
    ],
)
def test_invalid_input_rejected(client: TestClient, body: dict[str, Any]) -> None:
    assert client.post("/v1/chart", json=body).status_code == 422


def test_dasha_endpoint_consistent_with_chart(client: TestClient) -> None:
    for year_days in (365.25, 365.2425, 360):
        res = client.post(
            "/v1/dasha/vimshottari",
            json={"datetime_utc": WHEN, **DELHI, "config": {"dasha_year_days": year_days}},
        )
        assert res.status_code == 200
        d = res.json()
        moon = by_name(chart(client))["MOON"]
        assert d["moon_nakshatra"] == moon["nakshatra"]
        assert d["mahadashas"][0]["lord"] == moon["nakshatra_lord"]
        assert (
            d["mahadashas"][0]["start"] <= WHEN.replace("Z", "+00:00") < d["mahadashas"][0]["end"]
        )
        assert len(d["mahadashas"][0]["sub"][0]["sub"]) == 9  # Pratyantar level present
