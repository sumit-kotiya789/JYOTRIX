"""Vimshottari internal consistency: no reference dates, only sums, order and balance."""

import itertools

import pytest

from app.core import nakshatra as nk
from app.core.dasha.vimshottari import YEARS, Period, vimshottari

BIRTH = 2451545.0
NAK = 360 / 27


def test_years_total_120() -> None:
    assert sum(YEARS.values()) == 120
    assert set(YEARS) == set(nk.LORDS)


def _check_level(parent: Period, depth: int) -> None:
    subs = parent.sub
    assert len(subs) == 9
    assert subs[0].lord == parent.lord  # sub-periods start with the parent's own lord
    assert [s.lord for s in subs] == [
        nk.LORDS[(nk.LORDS.index(parent.lord) + k) % 9] for k in range(9)
    ]
    assert subs[0].start_jd == pytest.approx(parent.start_jd, abs=1e-6)
    assert subs[-1].end_jd == pytest.approx(parent.end_jd, abs=1e-6)
    for a, b in itertools.pairwise(subs):
        assert a.end_jd == pytest.approx(b.start_jd, abs=1e-9)
    parent_len = parent.end_jd - parent.start_jd
    for s in subs:
        assert s.end_jd - s.start_jd == pytest.approx(parent_len * YEARS[s.lord] / 120, rel=1e-9)
        if depth > 1:
            _check_level(s, depth - 1)


@pytest.mark.parametrize("year_days", [365.25, 365.2425, 360.0])
@pytest.mark.parametrize("moon", [0.0, 7.3, 200.123, 359.99])
def test_tree_consistency(moon: float, year_days: float) -> None:
    mds, balance = vimshottari(moon, BIRTH, year_days)
    total = mds[-1].end_jd - mds[0].start_jd
    assert total == pytest.approx(120 * year_days, rel=1e-12)
    assert mds[0].lord == nk.lord(nk.nakshatra(moon))
    assert mds[0].start_jd <= BIRTH < mds[0].end_jd
    assert (mds[0].end_jd - BIRTH) / year_days == pytest.approx(balance, rel=1e-9)
    for md in mds:
        assert md.end_jd - md.start_jd == pytest.approx(YEARS[md.lord] * year_days, rel=1e-12)
        _check_level(md, 2)


def test_moon_at_nakshatra_start_gives_full_first_dasha() -> None:
    mds, balance = vimshottari(3 * NAK, BIRTH, 365.25)  # 40 deg: Rohini starts, lord Moon
    assert mds[0].lord == "MOON"
    assert balance == pytest.approx(YEARS["MOON"])
    assert mds[0].start_jd == pytest.approx(BIRTH)


def test_balance_tracks_elapsed_fraction() -> None:
    _, balance = vimshottari(NAK * 0.25, BIRTH, 365.25)  # a quarter into Ashwini (Ketu)
    assert balance == pytest.approx(YEARS["KETU"] * 0.75)


def test_year_length_scales_dates() -> None:
    a, _ = vimshottari(100.0, BIRTH, 365.25)
    b, _ = vimshottari(100.0, BIRTH, 360.0)
    assert a[3].start_jd - BIRTH == pytest.approx((b[3].start_jd - BIRTH) * 365.25 / 360, rel=1e-9)
