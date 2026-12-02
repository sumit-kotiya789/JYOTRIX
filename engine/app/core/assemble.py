"""Assemble /v1/panchang and /v1/matching results from the pure modules."""

from dataclasses import asdict
from datetime import UTC, datetime, timedelta

from app.core import ephemeris, matching, panchang
from app.core import nakshatra as nk
from app.core.chart import manglik_out
from app.schemas.matching import (
    AshtakootaOut,
    CancellationOut,
    DashakootaOut,
    KootaOut,
    ManglikMatchOut,
    MatchingRequest,
    MatchingResponse,
    MoonOut,
    Person,
    PoruthamOut,
)
from app.schemas.panchang import (
    ElementSpan,
    Interval,
    KaranaSpan,
    PanchangRequest,
    PanchangResponse,
)
from app.version import ENGINE_VERSION, EPHEMERIS_VERSION

dt = ephemeris.jd_to_datetime


def _interval(span: tuple[float, float]) -> Interval:
    return Interval(start=dt(span[0]), end=dt(span[1]))


def _spans(spans: list[panchang.Span]) -> list[ElementSpan]:
    return [ElementSpan(number=s.number, start=dt(s.start_jd), end=dt(s.end_jd)) for s in spans]


def build_panchang(req: PanchangRequest) -> PanchangResponse:
    cfg = req.config
    midnight_utc = datetime(req.date.year, req.date.month, req.date.day) - timedelta(
        seconds=req.utc_offset_seconds
    )
    start = ephemeris.julian_day_ut(midnight_utc.replace(tzinfo=UTC))
    vara = req.date.isoweekday() % 7 + 1  # Sunday = 1
    with ephemeris.sidereal(cfg.ayanamsha):
        p = panchang.compute(start, start + 1.0, req.lat, req.lon, vara, cfg.sunrise)
        ayan = ephemeris.ayanamsha_value(p.sunrise)
    return PanchangResponse(
        engine_version=ENGINE_VERSION,
        ephemeris_version=EPHEMERIS_VERSION,
        config=cfg,
        date=req.date,
        vara=vara,
        sunrise=dt(p.sunrise),
        sunset=dt(p.sunset),
        next_sunrise=dt(p.next_sunrise),
        moonrise=dt(p.moonrise) if p.moonrise is not None else None,
        moonset=dt(p.moonset) if p.moonset is not None else None,
        ayanamsha_value=ayan,
        tithi=_spans(p.tithi),
        nakshatra=_spans(p.nakshatra),
        yoga=_spans(p.yoga),
        karana=[
            KaranaSpan(
                number=s.number,
                type=panchang.karana_type(s.number),
                start=dt(s.start_jd),
                end=dt(s.end_jd),
            )
            for s in p.karana
        ],
        rahu_kaal=_interval(p.rahu_kaal),
        yamaganda=_interval(p.yamaganda),
        gulika_kaal=_interval(p.gulika_kaal),
        abhijit=_interval(p.abhijit),
    )


def _person(
    person: Person, ayanamsha: str, node_type: str
) -> tuple[dict[str, ephemeris.Body], float]:
    jd = ephemeris.julian_day_ut(person.datetime_utc)
    with ephemeris.sidereal(ayanamsha):
        bodies = ephemeris.grahas(jd, node_type)
        _, asc, _ = ephemeris.house_cusps(jd, person.lat, person.lon, b"O")
    return bodies, asc


def _moon(lon: float) -> matching.Moon:
    return matching.Moon(nk.sign(lon), nk.nakshatra(lon), nk.pada(lon), nk.degree_in_sign(lon))


def _moon_out(lon: float) -> MoonOut:
    m = _moon(lon)
    return MoonOut(longitude=lon, sign=m.sign, nakshatra=m.nakshatra, pada=m.pada)


def build_matching(req: MatchingRequest) -> MatchingResponse:
    cfg, opts = req.config, req.options
    bodies_g, asc_g = _person(req.groom, cfg.ayanamsha, cfg.node_type)
    bodies_b, asc_b = _person(req.bride, cfg.ayanamsha, cfg.node_type)
    mg = manglik_out(bodies_g, asc_g if req.groom.time_known else None, opts.manglik_houses)
    mb = manglik_out(bodies_b, asc_b if req.bride.time_known else None, opts.manglik_houses)
    groom, bride = _moon(bodies_g["MOON"].longitude), _moon(bodies_b["MOON"].longitude)
    enabled = {str(k): v for k, v in opts.cancellations.items()}

    kootas = matching.ashtakoota(groom, bride)
    cancellations = matching.apply_cancellations(
        kootas, groom, bride, enabled, mg.is_manglik and mb.is_manglik,
        mg.is_manglik or mb.is_manglik,
    )  # fmt: skip
    manglik_cancelled = any(c.effective for c in cancellations if c.id == "MANGLIK_BOTH")

    ashta = dasha = None
    if opts.system == "ASHTAKOOTA":
        ashta = AshtakootaOut(
            kootas=[KootaOut(**asdict(k)) for k in kootas],
            total=sum(k.points for k in kootas),
            adjusted_total=sum(k.adjusted_points for k in kootas),
            max_total=sum(matching.KOOTA_MAX.values()),
        )
    else:
        # Nadi/Bhakoot cancellations belong to Ashtakoota; only Manglik applies here.
        cancellations = [c for c in cancellations if c.id not in matching.CANCELS_KOOTA]
        poruthams = matching.dashakoota(groom, bride)
        dasha = DashakootaOut(
            poruthams=[PoruthamOut(**asdict(p)) for p in poruthams],
            matches=sum(p.result == "MATCH" for p in poruthams),
            partial=sum(p.result == "PARTIAL" for p in poruthams),
        )

    return MatchingResponse(
        engine_version=ENGINE_VERSION,
        ephemeris_version=EPHEMERIS_VERSION,
        config=cfg,
        options=opts,
        rules_status="draft",
        groom_moon=_moon_out(bodies_g["MOON"].longitude),
        bride_moon=_moon_out(bodies_b["MOON"].longitude),
        ashtakoota=ashta,
        dashakoota=dasha,
        cancellations=[CancellationOut(**asdict(c)) for c in cancellations],
        manglik=ManglikMatchOut(
            groom=mg,
            bride=mb,
            dosha=(mg.is_manglik or mb.is_manglik) and not manglik_cancelled,
        ),
    )
