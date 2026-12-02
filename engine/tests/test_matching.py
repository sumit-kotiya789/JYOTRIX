"""Matching and Manglik: table integrity and rule logic only. The tables themselves are
drafts (TODO(astro-verify)); correctness against JHora comes from tests/golden/matching/."""

import itertools
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.core import manglik, matching
from app.core.matching import Moon
from app.main import app


@pytest.fixture(scope="module")
def client() -> Any:
    with TestClient(app) as c:
        yield c


def moon(nakshatra: int, pada: int = 2) -> Moon:
    """Moon in the middle of the given pada; sign derived from it."""
    lon = (nakshatra - 1) * 360 / 27 + (pada - 0.5) * 360 / 108
    return Moon(int(lon // 30) + 1, nakshatra, pada, lon % 30)


ALL_MOONS = [moon(n, p) for n in range(1, 28) for p in range(1, 5)]


# ---- table integrity ----


def test_yoni_table_is_symmetric_with_same_yoni_best() -> None:
    table = matching.YONI_SCORE
    n = len(matching.YONI_ANIMALS)
    assert len(table) == n and all(len(row) == n for row in table)
    for i, j in itertools.product(range(n), repeat=2):
        assert table[i][j] == table[j][i]
        assert 0 <= table[i][j] <= 4
    assert all(table[i][i] == 4 for i in range(n))


def test_yoni_animals_cover_27_nakshatras() -> None:
    counts = [matching.YONI.count(i) for i in range(len(matching.YONI_ANIMALS))]
    assert len(matching.YONI) == 27
    assert counts.count(2) == 13 and counts.count(1) == 1  # mongoose once (Abhijit omitted)


def test_gana_and_nadi_split_nakshatras_in_three_nines() -> None:
    assert sorted(matching.GANA.count(g) for g in (1, 2, 3)) == [9, 9, 9]
    nadis = [matching.nadi(n) for n in range(1, 28)]
    assert sorted(nadis.count(x) for x in (1, 2, 3)) == [9, 9, 9]


def test_friendship_tables_are_consistent() -> None:
    for planet in matching.FRIENDS:
        assert planet not in matching.FRIENDS[planet] | matching.ENEMIES[planet]
        assert not matching.FRIENDS[planet] & matching.ENEMIES[planet]


def test_rajju_and_vedha_tables() -> None:
    rajjus = [matching.rajju(n) for n in range(1, 28)]
    assert rajjus.count(5) == 3 and all(rajjus.count(r) == 6 for r in (1, 2, 3, 4))
    for pair in matching.VEDHA_PAIRS:
        assert len(pair) == 2 and all(1 <= n <= 27 for n in pair)


def test_score_bounds_over_all_moon_pairs() -> None:
    for g, b in itertools.product(ALL_MOONS[::3], ALL_MOONS[::5]):
        kootas = matching.ashtakoota(g, b)
        assert [k.id for k in kootas] == list(matching.KOOTA_MAX)
        for k in kootas:
            assert 0 <= k.points <= k.max_points
        assert sum(k.points for k in kootas) <= 36
        assert len(matching.dashakoota(g, b)) == 10


# ---- rule logic ----


def test_same_moon_rules() -> None:
    m = moon(10)
    k = {x.id: x for x in matching.ashtakoota(m, m)}
    assert k["NADI"].points == 0  # same nadi
    assert k["BHAKOOT"].points == 7  # 1/1 is not a bad pair
    assert k["TARA"].points == 3  # tara 1 both ways
    assert k["YONI"].points == 4 and k["GRAHA_MAITRI"].points == 5 and k["GANA"].points == 6


def test_bhakoot_bad_pairs() -> None:
    for d in range(1, 13):
        g = Moon(d, 1, 1, 10.0)
        b = Moon(1, 1, 1, 10.0)
        pts = {k.id: k.points for k in matching.ashtakoota(g, b)}["BHAKOOT"]
        assert pts == (0 if d in {2, 12, 5, 9, 6, 8} else 7)


def test_tara_counts_both_directions() -> None:
    assert matching.tara(1, 1) == 1
    assert matching.tara(1, 3) == 3 and matching.tara(1, 12) == 3
    assert matching.tara(27, 1) == 2


def test_nadi_cancellation_restores_points_only_when_enabled() -> None:
    g, b = moon(1, 1), moon(1, 3)  # same nakshatra, different pada
    for enabled, adjusted in ((True, 8.0), (False, 0.0)):
        kootas = matching.ashtakoota(g, b)
        rules = {r: enabled for r in matching.CANCELLATIONS}
        out = matching.apply_cancellations(kootas, g, b, rules, False, False)
        nadi = next(k for k in kootas if k.id == "NADI")
        assert nadi.points == 0 and nadi.adjusted_points == adjusted
        pada_rule = next(c for c in out if c.id == "NADI_SAME_NAKSHATRA_DIFF_PADA")
        assert pada_rule.applies and pada_rule.effective == enabled


def test_cancellation_not_effective_without_dosha() -> None:
    g, b = moon(1), moon(2)  # different nadi
    kootas = matching.ashtakoota(g, b)
    out = matching.apply_cancellations(kootas, g, b, {}, False, False)
    assert not any(c.effective for c in out)
    assert all(k.adjusted_points == k.points for k in kootas)


# ---- Manglik ----


def test_manglik_house_counting_and_sets() -> None:
    assert manglik.house_from(0.0, 35.0) == 2
    assert manglik.house_from(350.0, 5.0) == 2
    # Mars in Taurus (2nd from Aries Lagna); Moon and Venus in Taurus (1st from them)
    std = manglik.manglik(35.0, {"LAGNA": 5.0, "MOON": 40.0, "VENUS": 45.0}, "STANDARD")
    narrow = manglik.manglik(35.0, {"LAGNA": 5.0, "MOON": 40.0, "VENUS": 45.0}, "NARROW")
    assert [r.dosha for r in std.references] == [True, True, True]
    assert [r.dosha for r in narrow.references] == [False, True, True]
    assert std.severity == "HIGH" and narrow.severity == "HIGH"


def test_manglik_severity_counts_references() -> None:
    refs = {"LAGNA": 5.0, "MOON": 125.0, "VENUS": 125.0}  # Aries Lagna, Moon/Venus in Leo
    taurus = manglik.manglik(35.0, refs, "STANDARD")  # 2nd from Lagna, 10th from Leo
    assert [r.house for r in taurus.references] == [2, 10, 10]
    assert taurus.raw_severity == taurus.severity == "LOW" and not taurus.reduced
    capricorn = manglik.manglik(275.0, refs, "STANDARD")  # 10th and 6th: no dosha
    assert capricorn.mars_dignity == "EXALTED"
    assert capricorn.severity == "NONE" and not capricorn.reduced


def test_manglik_dignity_lowers_one_step() -> None:
    # Mars in Scorpio (own): 8th from Aries Lagna, 4th from Leo Moon/Venus -> 3 refs, HIGH
    m = manglik.manglik(215.0, {"LAGNA": 5.0, "MOON": 125.0, "VENUS": 125.0}, "STANDARD")
    assert m.raw_severity == "HIGH" and m.mars_dignity == "OWN"
    assert m.severity == "LOW" and m.reduced
    # Mars in Aries (own) only in Lagna: LOW -> NONE
    m = manglik.manglik(10.0, {"LAGNA": 5.0, "MOON": 125.0, "VENUS": 125.0}, "STANDARD")
    assert m.raw_severity == "LOW" and m.severity == "NONE" and m.reduced


def test_manglik_without_lagna() -> None:
    m = manglik.manglik(35.0, {"MOON": 125.0, "VENUS": 125.0}, "STANDARD")
    assert [r.reference for r in m.references] == ["MOON", "VENUS"]


# ---- endpoints ----

GROOM = {"datetime_utc": "1990-05-10T04:00:00Z", "lat": 28.6, "lon": 77.2}
BRIDE = {"datetime_utc": "1992-08-20T10:30:00Z", "lat": 19.07, "lon": 72.88}


def test_chart_has_manglik_for_both_house_sets(client: TestClient) -> None:
    res = client.post("/v1/chart", json=GROOM).json()
    assert [m["houses"] for m in res["manglik"]] == ["STANDARD", "NARROW"]
    assert [r["reference"] for r in res["manglik"][0]["references"]] == ["LAGNA", "MOON", "VENUS"]
    res = client.post("/v1/chart", json={**GROOM, "time_known": False}).json()
    assert [r["reference"] for r in res["manglik"][0]["references"]] == ["MOON", "VENUS"]


def test_matching_endpoint_ashtakoota(client: TestClient) -> None:
    res = client.post("/v1/matching", json={"groom": GROOM, "bride": BRIDE})
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["rules_status"] == "draft" and body["dashakoota"] is None
    a = body["ashtakoota"]
    assert a["max_total"] == 36
    assert a["total"] == sum(k["points"] for k in a["kootas"])
    assert a["adjusted_total"] >= a["total"]
    assert [c["id"] for c in body["cancellations"]] == list(matching.CANCELLATIONS)


def test_matching_endpoint_dashakoota_and_options(client: TestClient) -> None:
    body = {
        "groom": GROOM,
        "bride": BRIDE,
        "options": {"system": "DASHAKOOTA", "manglik_houses": "NARROW",
                    "cancellations": {"MANGLIK_BOTH": False}},
    }  # fmt: skip
    res = client.post("/v1/matching", json=body).json()
    assert res["ashtakoota"] is None
    assert [p["id"] for p in res["dashakoota"]["poruthams"]] == list(matching.PORUTHAMS)
    assert [c["id"] for c in res["cancellations"]] == ["MANGLIK_BOTH"]
    assert res["cancellations"][0]["enabled"] is False
    assert res["manglik"]["groom"]["houses"] == "NARROW"
    either = res["manglik"]["groom"]["is_manglik"] or res["manglik"]["bride"]["is_manglik"]
    assert res["manglik"]["dosha"] == either  # MANGLIK_BOTH disabled: no mutual cancellation


def test_matching_rejects_unknown_cancellation(client: TestClient) -> None:
    body = {"groom": GROOM, "bride": BRIDE, "options": {"cancellations": {"MADE_UP": True}}}
    assert client.post("/v1/matching", json=body).status_code == 422
