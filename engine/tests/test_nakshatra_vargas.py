"""Pure arithmetic checks: segment boundaries, counts and the classical navamsa rule."""

import pytest

from app.core import nakshatra as nk
from app.core.vargas import d9

NAK = 360 / 27
PADA = 360 / 108


def test_exact_boundaries_fall_into_next_segment() -> None:
    assert (nk.nakshatra(0.0), nk.pada(0.0), nk.sign(0.0)) == (1, 1, 1)
    # 40 deg = exactly 3 nakshatras; naive lon // 13.333 floors to 2 here
    assert (nk.nakshatra(40.0), nk.pada(40.0)) == (4, 1)
    assert (nk.nakshatra(120.0), nk.pada(120.0)) == (10, 1)
    assert nk.sign(30.0) == 2 and nk.degree_in_sign(30.0) == 0.0
    assert (nk.nakshatra(360.0), nk.sign(360.0)) == (1, 1)


def test_just_below_boundaries() -> None:
    assert (nk.nakshatra(40.0 - 1e-9), nk.pada(40.0 - 1e-9)) == (3, 4)
    assert (nk.nakshatra(359.999999), nk.pada(359.999999), nk.sign(359.999999)) == (27, 4, 12)


@pytest.mark.parametrize("i", range(108))
def test_108_padas_map_to_27_nakshatras(i: int) -> None:
    mid = (i + 0.5) * PADA
    assert nk.nakshatra(mid) == i // 4 + 1
    assert nk.pada(mid) == i % 4 + 1


def test_lords_repeat_every_nine() -> None:
    assert [nk.lord(n) for n in (1, 10, 19)] == ["KETU"] * 3
    assert len({nk.lord(n) for n in range(1, 28)}) == 9
    assert all(nk.lord(n) == nk.lord(n + 9) for n in range(1, 19))


def test_fraction_elapsed() -> None:
    assert nk.fraction_elapsed(0.0) == 0.0
    assert nk.fraction_elapsed(NAK / 2) == pytest.approx(0.5)
    assert 0 <= nk.fraction_elapsed(359.9999999) < 1


@pytest.mark.parametrize("s", range(1, 13))
def test_navamsa_classical_start(s: int) -> None:
    # movable signs start from themselves, fixed from the 9th, dual from the 5th
    offset = {0: 0, 1: 8, 2: 4}[(s - 1) % 3]
    start = (s - 1 + offset) % 12 + 1
    lon0 = (s - 1) * 30.0
    assert [d9(lon0 + (k + 0.5) * PADA) for k in range(9)] == [
        (start - 1 + k) % 12 + 1 for k in range(9)
    ]


def test_navamsa_of_exact_part_boundary() -> None:
    assert d9(30.0) == 10  # 0 Taurus -> Capricorn
    assert d9(30.0 - 1e-9) == 9  # last part of Aries -> Sagittarius
