"""Import GeoNames places into PostgreSQL (table `places`). Stdlib only.

Sources (downloaded once into geo/data/, gitignored):
  cities1000.zip         populated places with >= 1000 people, worldwide
  IN.zip                 every GeoNames feature in India; only populated places (class P) kept
  alternatenames/IN.zip  alternate names for India, used for language-tagged Hindi names
  admin1CodesASCII.txt   state / province names

Hindi name: GeoNames "hi" alternate name (preferred > short > first); if none, the first
Devanagari alternate name from the place's own row (may be Marathi/Nepali spelling).

Usage (repo root): python -I geo/import_geonames.py
Reads DATABASE_URL and PG_BIN from .env; the password is passed via PGPASSWORD, never printed.
Idempotent: upserts by geonameId, never deletes (birth records reference places).
"""

import csv
import io
import os
import subprocess
import sys
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "geo" / "data"
DUMP = "https://download.geonames.org/export/dump/"
SOURCES = {
    "cities1000.zip": DUMP + "cities1000.zip",
    "IN.zip": DUMP + "IN.zip",
    "IN-alternatenames.zip": DUMP + "alternatenames/IN.zip",
    "admin1CodesASCII.txt": DUMP + "admin1CodesASCII.txt",
}
COLUMNS = ["geonameId", "name", "asciiName", "nameHi", "admin1", "admin1Hi", "country", "lat", "lon", "tzId", "population"]
csv.field_size_limit(10_000_000)


def load_env() -> dict[str, str]:
    env = {}
    for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def fetch() -> None:
    DATA.mkdir(parents=True, exist_ok=True)
    for name, url in SOURCES.items():
        target = DATA / name
        if not target.exists():
            print(f"downloading {name}")
            with urllib.request.urlopen(url, timeout=300) as r:
                target.write_bytes(r.read())


def rows(zip_name: str, member: str) -> "csv.reader[list[str]]":
    z = zipfile.ZipFile(DATA / zip_name)
    return csv.reader(io.TextIOWrapper(z.open(member), encoding="utf-8"), delimiter="\t", quoting=csv.QUOTE_NONE)


def is_devanagari(s: str) -> bool:
    return any("\u0900" <= ch <= "\u097f" for ch in s)


def hindi_names() -> dict[int, str]:
    """geonameId -> best "hi" alternate name (India file)."""
    best: dict[int, tuple[int, str]] = {}
    for r in rows("IN-alternatenames.zip", "IN.txt"):
        # alternateNameId, geonameid, isolanguage, name, isPreferred, isShort, isColloquial, isHistoric, from, to
        if len(r) < 8 or r[2] != "hi" or r[6] == "1" or r[7] == "1":
            continue
        rank = 2 if r[4] == "1" else 1 if r[5] == "1" else 0
        gid = int(r[1])
        if gid not in best or rank > best[gid][0]:
            best[gid] = (rank, r[3])
    return {gid: name for gid, (_, name) in best.items()}


def admin1_names() -> dict[str, tuple[str, int]]:
    out = {}
    for line in (DATA / "admin1CodesASCII.txt").read_text(encoding="utf-8").splitlines():
        code, name, _ascii, gid = line.split("\t")
        out[code] = (name, int(gid))
    return out


def esc(v: object) -> str:
    if v is None or v == "":
        return r"\N"
    s = str(v)
    return s.replace("\\", "\\\\").replace("\t", "\\t").replace("\n", "\\n").replace("\r", "\\r")


def build_tsv(out: Path) -> int:
    hi = hindi_names()
    admin1 = admin1_names()
    seen: set[int] = set()
    n = 0
    with out.open("w", encoding="utf-8", newline="\n") as f:
        for source, member, populated_only in (("cities1000.zip", "cities1000.txt", False), ("IN.zip", "IN.txt", True)):
            for r in rows(source, member):
                # geonameid name asciiname alternatenames lat lon fclass fcode country cc2 admin1 ... population(14) ... timezone(17)
                if len(r) < 18 or (populated_only and r[6] != "P") or not r[17]:
                    continue
                gid = int(r[0])
                if gid in seen:
                    continue
                seen.add(gid)
                name_hi = hi.get(gid) or next((a for a in r[3].split(",") if is_devanagari(a)), None)
                a1_name, a1_gid = admin1.get(f"{r[8]}.{r[10]}", (None, None))
                a1_hi = hi.get(a1_gid) if a1_gid else None
                values = [gid, r[1], r[2] or r[1], name_hi, a1_name, a1_hi, r[8], r[4], r[5], r[17], r[14] or 0]
                f.write("\t".join(esc(v) for v in values) + "\n")
                n += 1
    return n


def load(tsv: Path, env: dict[str, str]) -> None:
    url = urllib.parse.urlparse(env["DATABASE_URL"])
    cols = ", ".join(f'"{c}"' for c in COLUMNS)
    updates = ", ".join(f'"{c}" = EXCLUDED."{c}"' for c in COLUMNS[1:])
    script = f"""
BEGIN;
CREATE TEMP TABLE places_in (LIKE places INCLUDING DEFAULTS) ON COMMIT DROP;
\\copy places_in ({cols}) FROM '{tsv.as_posix()}' WITH (FORMAT text)
INSERT INTO places ({cols}) SELECT {cols} FROM places_in
ON CONFLICT ("geonameId") DO UPDATE SET {updates};
COMMIT;
ANALYZE places;
SELECT count(*) AS places, count("nameHi") AS with_hindi FROM places;
"""
    sql_file = DATA / "load.sql"
    sql_file.write_text(script, encoding="utf-8")
    psql = str(Path(env["PG_BIN"]) / "psql")
    child_env = {**os.environ, "PGPASSWORD": urllib.parse.unquote(url.password or "")}
    args = [psql, "-h", url.hostname or "localhost", "-p", str(url.port or 5432), "-U", urllib.parse.unquote(url.username or ""),
            "-d", url.path.lstrip("/"), "-v", "ON_ERROR_STOP=1", "-q", "-f", str(sql_file)]  # fmt: skip
    subprocess.run(args, env=child_env, check=True)


def main() -> int:
    env = load_env()
    fetch()
    tsv = DATA / "places.tsv"
    print(f"rows prepared: {build_tsv(tsv)}")
    load(tsv, env)
    return 0


if __name__ == "__main__":
    sys.exit(main())
