import json
import tomllib
from pathlib import Path

import pytest
import swisseph as swe
from fastapi.testclient import TestClient

from app.core import ephemeris
from app.ephe_manifest import FILES
from app.main import app
from app.version import ENGINE_VERSION

ROOT = Path(__file__).resolve().parents[1]
JD_2000 = 2451545.0


def test_health_ok_with_real_files() -> None:
    with TestClient(app) as client:
        res = client.get("/v1/health")
    body = res.json()
    assert res.status_code == 200, f"{body['ephe_problems']} - run scripts/download_ephe.py"
    assert body["status"] == "ok"
    assert body["engine_version"] == ENGINE_VERSION
    assert body["ephemeris_version"].startswith("swisseph-")


def test_health_503_when_files_missing(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(ephemeris, "EPHE_PATH", tmp_path)
    with TestClient(app) as client:
        res = client.get("/v1/health")
    assert res.status_code == 503
    assert res.json()["ephe_files_present"] is False
    assert len(res.json()["ephe_problems"]) == 4


def test_checksum_mismatch_detected(tmp_path: Path) -> None:
    for name in FILES:
        (tmp_path / name).write_bytes(b"not an ephemeris")
    assert all("checksum mismatch" in p for p in ephemeris.file_problems(tmp_path))


def test_real_files_used_not_moshier() -> None:
    ephemeris.init()
    _, retflag = swe.calc_ut(JD_2000, swe.SUN, swe.FLG_SWIEPH)
    assert retflag & swe.FLG_SWIEPH


def test_moshier_fallback_is_silent(tmp_path: Path) -> None:
    """Documents why every calculation must check retflag: no error, just Moshier."""
    swe.set_ephe_path(str(tmp_path))
    try:
        _, retflag = swe.calc_ut(JD_2000, swe.SUN, swe.FLG_SWIEPH)
        assert not retflag & swe.FLG_SWIEPH
    finally:
        ephemeris.init()


def test_version_matches_pyproject() -> None:
    pyproject = tomllib.loads((ROOT / "pyproject.toml").read_text(encoding="utf-8"))
    assert pyproject["project"]["version"] == ENGINE_VERSION


def test_openapi_json_is_current() -> None:
    committed = json.loads((ROOT / "openapi.json").read_text(encoding="utf-8"))
    assert committed == app.openapi(), "run: uv run python scripts/export_openapi.py"
