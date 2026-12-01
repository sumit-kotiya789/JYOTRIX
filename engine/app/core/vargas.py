"""Divisional charts. Add D2-D60 here as entries in VARGAS (M1 ships D1 and D9)."""

import math
from collections.abc import Callable

from app.core.nakshatra import norm, sign


def d9(lon: float) -> int:
    """Navamsa sign 1-12. Counting 3 deg 20 min parts continuously from 0 Aries gives the
    classical rule: movable signs start from themselves, fixed from the 9th, dual from the 5th."""
    return math.floor(norm(lon) * 108 / 360) % 12 + 1


VARGAS: dict[str, Callable[[float], int]] = {"D1": sign, "D9": d9}
