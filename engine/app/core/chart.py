"""Assemble /v1/chart and /v1/dasha/vimshottari results from the pure modules."""

from dataclasses import asdict

from app.core import ephemeris, houses, manglik
from app.core import nakshatra as nk
from app.core.dasha.vimshottari import Period, vimshottari
from app.core.vargas import d9
from app.schemas.calc import (
    BhavaChalit,
    CalcRequest,
    ChartResponse,
    DashaPeriod,
    DashaResponse,
    GrahaPosition,
    HousesOut,
    ManglikOut,
    Point,
)
from app.version import ENGINE_VERSION, EPHEMERIS_VERSION


def _point(lon: float, cusps: list[float]) -> dict[str, object]:
    nak = nk.nakshatra(lon)
    return {
        "longitude": lon,
        "sign": nk.sign(lon),
        "degree_in_sign": nk.degree_in_sign(lon),
        "nakshatra": nak,
        "pada": nk.pada(lon),
        "nakshatra_lord": nk.lord(nak),
        "d9_sign": d9(lon),
        "house": houses.house_of(lon, cusps),
    }


def manglik_out(
    bodies: dict[str, ephemeris.Body], ascendant: float | None, house_set: str
) -> ManglikOut:
    refs = {"MOON": bodies["MOON"].longitude, "VENUS": bodies["VENUS"].longitude}
    if ascendant is not None:
        refs = {"LAGNA": ascendant, **refs}
    m = manglik.manglik(bodies["MARS"].longitude, refs, house_set)
    return ManglikOut(
        houses=house_set,  # type: ignore[arg-type]
        references=[asdict(r) for r in m.references],  # type: ignore[misc]
        mars_sign=m.mars_sign,
        mars_dignity=m.mars_dignity,  # type: ignore[arg-type]
        raw_severity=m.raw_severity,  # type: ignore[arg-type]
        severity=m.severity,  # type: ignore[arg-type]
        reduced=m.reduced,
        is_manglik=m.severity != "NONE",
    )


def build_chart(req: CalcRequest) -> ChartResponse:
    cfg = req.config
    jd = ephemeris.julian_day_ut(req.datetime_utc)
    with ephemeris.sidereal(cfg.ayanamsha):
        bodies = ephemeris.grahas(jd, cfg.node_type)
        ayan = ephemeris.ayanamsha_value(jd)
        h = houses.compute(jd, req.lat, req.lon, cfg.house_system)
        chalit = houses.bhava_chalit(jd, req.lat, req.lon) if cfg.bhava_chalit else None

    grahas = [
        GrahaPosition(
            name=name,  # type: ignore[arg-type]
            latitude=b.latitude,
            speed=b.speed,
            retrograde=b.speed < 0,
            bhava=houses.house_of(b.longitude, chalit[1]) if chalit else None,
            **_point(b.longitude, h.cusps),  # type: ignore[arg-type]
        )
        for name, b in bodies.items()
    ]
    return ChartResponse(
        engine_version=ENGINE_VERSION,
        ephemeris_version=EPHEMERIS_VERSION,
        config=cfg,
        julian_day_ut=jd,
        ayanamsha_value=ayan,
        ascendant=Point(**_point(h.ascendant, h.cusps)),  # type: ignore[arg-type]
        grahas=grahas,
        houses=HousesOut(system=h.system, system_used=h.system_used, cusps=h.cusps, mc=h.mc),  # type: ignore[arg-type]
        bhava_chalit=BhavaChalit(madhya=chalit[0], sandhi=chalit[1]) if chalit else None,
        manglik=[
            manglik_out(bodies, h.ascendant if req.time_known else None, hs)
            for hs in manglik.HOUSE_SETS
        ],
        warnings=h.warnings,
    )


def _period(p: Period) -> DashaPeriod:
    return DashaPeriod(
        lord=p.lord,  # type: ignore[arg-type]
        start=ephemeris.jd_to_datetime(p.start_jd),
        end=ephemeris.jd_to_datetime(p.end_jd),
        sub=[_period(s) for s in p.sub],
    )


def build_dasha(req: CalcRequest) -> DashaResponse:
    cfg = req.config
    jd = ephemeris.julian_day_ut(req.datetime_utc)
    with ephemeris.sidereal(cfg.ayanamsha):
        moon = ephemeris.grahas(jd, cfg.node_type)["MOON"].longitude
    periods, balance = vimshottari(moon, jd, cfg.dasha_year_days)
    return DashaResponse(
        engine_version=ENGINE_VERSION,
        ephemeris_version=EPHEMERIS_VERSION,
        config=cfg,
        moon_longitude=moon,
        moon_nakshatra=nk.nakshatra(moon),
        balance_years=balance,
        mahadashas=[_period(p) for p in periods],
    )
