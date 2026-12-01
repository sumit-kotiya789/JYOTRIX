"""Pinned Swiss Ephemeris data files (1200-2400 CE).

Stdlib only: imported by scripts/download_ephe.py before dependencies are installed.
Changing COMMIT or FILES changes EPHEMERIS_VERSION, so stored charts stay traceable.
"""

COMMIT = "6cf69dd97018c810f7bcc0f130cc87ea55ac836f"  # github.com/aloistr/swisseph
BASE_URL = f"https://raw.githubusercontent.com/aloistr/swisseph/{COMMIT}/ephe/"

FILES = {  # name -> sha256
    "sepl_12.se1": "4f7e31c95c0ad33161072a9d33b2ad20fc3db3069ef28f6455d877862bff3a6e",
    "semo_12.se1": "1c65fdbb854f350d3de36afc3e4ac126a53f360ae4f6dcb57beed7c690e7eb61",
    "sepl_18.se1": "9f057b316b1890a7f9340d0bf92db96edbab4939dbcc54762b62f6a70a059eb0",
    "semo_18.se1": "1ca07bd67c24374d77226180c20a4f9996cba013697894810518e7eb582ca4f7",
}
