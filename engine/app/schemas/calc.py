from datetime import UTC, datetime
from enum import StrEnum
from typing import Any, Literal

from pydantic import AwareDatetime, BaseModel, Field, field_validator, model_validator


class Preset(StrEnum):
    PARASHARI = "PARASHARI"
    KP = "KP"
    CUSTOM = "CUSTOM"


class Ayanamsha(StrEnum):
    LAHIRI = "LAHIRI"  # SE_SIDM_LAHIRI (default)
    LAHIRI_1940 = "LAHIRI_1940"
    LAHIRI_VP285 = "LAHIRI_VP285"
    LAHIRI_ICRC = "LAHIRI_ICRC"
    KP = "KP"  # SE_SIDM_KRISHNAMURTI (A10)
    KP_VP291 = "KP_VP291"
    RAMAN = "RAMAN"
    TRUE_CHITRAPAKSHA = "TRUE_CHITRAPAKSHA"
    YUKTESHWAR = "YUKTESHWAR"
    FAGAN_BRADLEY = "FAGAN_BRADLEY"


class HouseSystem(StrEnum):
    WHOLE_SIGN = "WHOLE_SIGN"
    SRIPATI = "SRIPATI"
    PLACIDUS = "PLACIDUS"


class NodeType(StrEnum):
    MEAN = "MEAN"
    TRUE = "TRUE"


class Sunrise(StrEnum):
    UPPER_LIMB_REFRACTION = "UPPER_LIMB_REFRACTION"
    UPPER_LIMB_NO_REFRACTION = "UPPER_LIMB_NO_REFRACTION"
    CENTER_REFRACTION = "CENTER_REFRACTION"
    CENTER_NO_REFRACTION = "CENTER_NO_REFRACTION"


# Presets only pick combinations; explicitly sent fields win.
PRESETS: dict[Preset, dict[str, Any]] = {
    Preset.PARASHARI: {"ayanamsha": "LAHIRI", "house_system": "WHOLE_SIGN", "bhava_chalit": True},
    Preset.KP: {"ayanamsha": "KP", "house_system": "PLACIDUS"},
    Preset.CUSTOM: {},
}


DASHA_YEAR_DAYS = (365.25, 365.2425, 360.0)  # Julian, Gregorian/tropical, savana


class CalcConfig(BaseModel):
    preset: Preset = Preset.PARASHARI
    ayanamsha: Ayanamsha = Ayanamsha.LAHIRI
    house_system: HouseSystem = HouseSystem.WHOLE_SIGN
    node_type: NodeType = NodeType.MEAN
    bhava_chalit: bool = False
    dasha_year_days: float = Field(
        default=365.25, json_schema_extra={"enum": list(DASHA_YEAR_DAYS)}
    )
    sunrise: Sunrise = Sunrise.UPPER_LIMB_REFRACTION  # used by Panchang (M3)

    @field_validator("dasha_year_days")
    @classmethod
    def known_year_length(cls, v: float) -> float:
        if v not in DASHA_YEAR_DAYS:
            raise ValueError(f"dasha_year_days must be one of {DASHA_YEAR_DAYS}")
        return v

    @model_validator(mode="before")
    @classmethod
    def apply_preset(cls, data: Any) -> Any:
        if isinstance(data, dict):
            preset = Preset(data.get("preset", Preset.PARASHARI))
            data = {**PRESETS[preset], **data}
        return data


EPHE_MIN = datetime(1200, 1, 1, tzinfo=UTC)
EPHE_MAX = datetime(2399, 12, 31, 23, 59, 59, tzinfo=UTC)


class CalcRequest(BaseModel):
    datetime_utc: AwareDatetime
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    config: CalcConfig = CalcConfig()
    time_known: bool = Field(True, description="false: Lagna is left out of the Manglik check")

    @field_validator("datetime_utc")
    @classmethod
    def in_ephemeris_range(cls, v: datetime) -> datetime:
        v = v.astimezone(UTC)
        if not EPHE_MIN <= v <= EPHE_MAX:
            raise ValueError(
                "datetime_utc must be within 1200-01-01 .. 2399-12-31 (ephemeris range)"
            )
        return v


Graha = Literal["SUN", "MOON", "MARS", "MERCURY", "JUPITER", "VENUS", "SATURN", "RAHU", "KETU"]


class Point(BaseModel):
    longitude: float
    sign: int = Field(description="1 = Aries .. 12 = Pisces")
    degree_in_sign: float
    nakshatra: int = Field(description="1 = Ashwini .. 27 = Revati")
    pada: int
    nakshatra_lord: Graha
    d9_sign: int
    house: int


class GrahaPosition(Point):
    name: Graha
    latitude: float
    speed: float = Field(description="degrees/day in longitude")
    retrograde: bool
    bhava: int | None = Field(None, description="Bhava Chalit (Sripati) bhava, when requested")


class HousesOut(BaseModel):
    system: HouseSystem
    system_used: str
    cusps: list[float] = Field(description="start of houses 1-12")
    mc: float


class BhavaChalit(BaseModel):
    madhya: list[float]
    sandhi: list[float] = Field(description="start of bhavas 1-12")


ManglikHouses = Literal["STANDARD", "NARROW"]
Severity = Literal["NONE", "LOW", "HIGH"]


class ManglikReference(BaseModel):
    reference: Literal["LAGNA", "MOON", "VENUS"]
    house: int = Field(description="Mars' house counted by sign from the reference")
    dosha: bool


class ManglikOut(BaseModel):
    houses: ManglikHouses = Field(description="STANDARD = 1,2,4,7,8,12; NARROW = 1,4,7,8,12")
    references: list[ManglikReference]
    mars_sign: int
    mars_dignity: Literal["OWN", "EXALTED"] | None
    raw_severity: Severity
    severity: Severity = Field(description="after the Mars dignity reduction")
    reduced: bool
    is_manglik: bool


class ChartResponse(BaseModel):
    engine_version: str
    ephemeris_version: str
    config: CalcConfig
    julian_day_ut: float
    ayanamsha_value: float
    ascendant: Point
    grahas: list[GrahaPosition]
    houses: HousesOut
    bhava_chalit: BhavaChalit | None
    manglik: list[ManglikOut] = Field(description="one entry per house set (spec A27)")
    warnings: list[str]


class DashaPeriod(BaseModel):
    lord: Graha
    start: datetime
    end: datetime
    sub: list["DashaPeriod"] = []


class DashaResponse(BaseModel):
    engine_version: str
    ephemeris_version: str
    config: CalcConfig
    moon_longitude: float
    moon_nakshatra: int
    balance_years: float = Field(description="remaining years of the first Mahadasha at birth")
    mahadashas: list[DashaPeriod]
