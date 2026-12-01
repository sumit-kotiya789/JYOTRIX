"""Swiss Ephemeris setup. Real .se1 files only, never the Moshier fallback.

Swiss Ephemeris silently falls back to Moshier when a file is missing or a date is out of
range, so every calculation (M1+) must also check `retflag & swe.FLG_SWIEPH`.
"""

import hashlib
import os
from pathlib import Path

import swisseph as swe

from app.ephe_manifest import FILES

EPHE_PATH = Path(os.environ.get("JYOTRIX_EPHE_PATH", Path(__file__).resolve().parents[2] / "ephe"))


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
