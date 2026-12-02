from datetime import UTC, datetime
from typing import Literal

from pydantic import AwareDatetime, BaseModel, Field, field_validator

from app.schemas.calc import EPHE_MAX, EPHE_MIN, CalcConfig, ManglikHouses, ManglikOut


class Person(BaseModel):
    datetime_utc: AwareDatetime
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    time_known: bool = True

    @field_validator("datetime_utc")
    @classmethod
    def in_ephemeris_range(cls, v: datetime) -> datetime:
        v = v.astimezone(UTC)
        if not EPHE_MIN <= v <= EPHE_MAX:
            raise ValueError(
                "datetime_utc must be within 1200-01-01 .. 2399-12-31 (ephemeris range)"
            )
        return v


CancellationId = Literal[
    "NADI_SAME_RASI_DIFF_NAKSHATRA",
    "NADI_SAME_NAKSHATRA_DIFF_RASI",
    "NADI_SAME_NAKSHATRA_DIFF_PADA",
    "BHAKOOT_SAME_LORD",
    "BHAKOOT_FRIENDLY_LORDS",
    "MANGLIK_BOTH",
]


class MatchingOptions(BaseModel):
    system: Literal["ASHTAKOOTA", "DASHAKOOTA"] = "ASHTAKOOTA"
    manglik_houses: ManglikHouses = "STANDARD"
    cancellations: dict[CancellationId, bool] = Field(
        default_factory=dict, description="rule id -> enabled; rules left out are enabled"
    )


class MatchingRequest(BaseModel):
    groom: Person
    bride: Person
    config: CalcConfig = CalcConfig()
    options: MatchingOptions = MatchingOptions()


class MoonOut(BaseModel):
    longitude: float
    sign: int
    nakshatra: int
    pada: int


class KootaOut(BaseModel):
    id: Literal["VARNA", "VASHYA", "TARA", "YONI", "GRAHA_MAITRI", "GANA", "BHAKOOT", "NADI"]
    max_points: float
    points: float
    adjusted_points: float
    groom: int | str = Field(description="group, count or lord behind the score")
    bride: int | str
    cancelled_by: list[CancellationId]


class AshtakootaOut(BaseModel):
    kootas: list[KootaOut]
    total: float
    adjusted_total: float
    max_total: float


class PoruthamOut(BaseModel):
    id: Literal[
        "DINA", "GANA", "MAHENDRA", "STREE_DEERGHA", "YONI",
        "RASI", "RASI_ADHIPATI", "VASYA", "RAJJU", "VEDHA",
    ]  # fmt: skip
    result: Literal["MATCH", "PARTIAL", "NO"]
    groom: int | str
    bride: int | str


class DashakootaOut(BaseModel):
    poruthams: list[PoruthamOut]
    matches: int
    partial: int


class CancellationOut(BaseModel):
    id: CancellationId
    enabled: bool
    applies: bool = Field(description="the rule's condition holds")
    effective: bool = Field(description="enabled, applies, and its dosha is present")


class ManglikMatchOut(BaseModel):
    groom: ManglikOut
    bride: ManglikOut
    dosha: bool = Field(description="Manglik mismatch remains after cancellations")


class MatchingResponse(BaseModel):
    engine_version: str
    ephemeris_version: str
    config: CalcConfig
    options: MatchingOptions
    rules_status: Literal["draft"] = Field(
        "draft", description="scoring tables and cancellations await verification (A29)"
    )
    groom_moon: MoonOut
    bride_moon: MoonOut
    ashtakoota: AshtakootaOut | None
    dashakoota: DashakootaOut | None
    cancellations: list[CancellationOut]
    manglik: ManglikMatchOut
