"""Version identifiers stored with every chart snapshot."""

import swisseph as swe

from app.ephe_manifest import COMMIT

ENGINE_VERSION = "0.1.0"  # keep in sync with pyproject.toml (tests check)
EPHEMERIS_VERSION = f"swisseph-{swe.version}+ephe-{COMMIT[:7]}"
