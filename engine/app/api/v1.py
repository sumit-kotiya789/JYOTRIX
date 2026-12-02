from fastapi import APIRouter, HTTPException, Response

from app.core import ephemeris
from app.core.assemble import build_matching, build_panchang
from app.core.chart import build_chart, build_dasha
from app.core.panchang import NoSunrise
from app.schemas.calc import CalcRequest, ChartResponse, DashaResponse
from app.schemas.health import HealthResponse
from app.schemas.matching import MatchingRequest, MatchingResponse
from app.schemas.panchang import PanchangRequest, PanchangResponse
from app.version import ENGINE_VERSION, EPHEMERIS_VERSION

router = APIRouter()


@router.get("/health", responses={503: {"model": HealthResponse}})
def health(response: Response) -> HealthResponse:
    problems = ephemeris.file_problems()
    if problems:
        response.status_code = 503
    return HealthResponse(
        status="error" if problems else "ok",
        engine_version=ENGINE_VERSION,
        ephemeris_version=EPHEMERIS_VERSION,
        ephe_files_present=not problems,
        ephe_problems=problems,
    )


@router.post("/chart")
def chart(req: CalcRequest) -> ChartResponse:
    try:
        return build_chart(req)
    except ephemeris.EphemerisError as e:
        raise HTTPException(503, str(e)) from e


@router.post("/dasha/vimshottari")
def dasha(req: CalcRequest) -> DashaResponse:
    try:
        return build_dasha(req)
    except ephemeris.EphemerisError as e:
        raise HTTPException(503, str(e)) from e


@router.post("/panchang", responses={422: {"description": "invalid input or no sunrise"}})
def panchang(req: PanchangRequest) -> PanchangResponse:
    try:
        return build_panchang(req)
    except NoSunrise as e:
        raise HTTPException(422, str(e)) from e
    except ephemeris.EphemerisError as e:
        raise HTTPException(503, str(e)) from e


@router.post("/matching")
def matching(req: MatchingRequest) -> MatchingResponse:
    try:
        return build_matching(req)
    except ephemeris.EphemerisError as e:
        raise HTTPException(503, str(e)) from e
