"""pyswisseph keeps per-thread state; FastAPI runs sync endpoints in a thread pool.
Charts computed concurrently in fresh threads must equal the sequential results."""

from concurrent.futures import ThreadPoolExecutor

from app.core.chart import build_chart
from app.core.ephemeris import AYANAMSHA_MODES
from app.schemas.calc import CalcRequest


def test_parallel_charts_match_sequential() -> None:
    reqs = [
        CalcRequest.model_validate(
            {
                "datetime_utc": "1987-06-15T03:21:00Z",
                "lat": 19.07,
                "lon": 72.88,
                "config": {"preset": "CUSTOM", "ayanamsha": a, "house_system": h},
            }
        )
        for a in AYANAMSHA_MODES
        for h in ("WHOLE_SIGN", "PLACIDUS", "SRIPATI")
    ]
    sequential = [build_chart(r).model_dump() for r in reqs]
    with ThreadPoolExecutor(max_workers=8) as pool:
        parallel = [c.model_dump() for c in pool.map(build_chart, reqs)]
    assert parallel == sequential
