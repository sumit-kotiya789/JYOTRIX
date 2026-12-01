"""Download the pinned Swiss Ephemeris files into engine/ephe/ and verify SHA-256.

Stdlib only. Usage (any Python 3): python engine/scripts/download_ephe.py
"""

import hashlib
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app.ephe_manifest import BASE_URL, FILES  # noqa: E402

EPHE = ROOT / "ephe"


def main() -> int:
    EPHE.mkdir(exist_ok=True)
    for name, digest in FILES.items():
        target = EPHE / name
        if target.is_file() and hashlib.sha256(target.read_bytes()).hexdigest() == digest:
            print(f"ok       {name}")
            continue
        with urllib.request.urlopen(BASE_URL + name, timeout=60) as resp:
            data = resp.read()
        if hashlib.sha256(data).hexdigest() != digest:
            print(f"FAILED   {name}: checksum mismatch, file not written", file=sys.stderr)
            return 1
        target.write_bytes(data)
        print(f"fetched  {name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
