from datetime import date as Date
from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.schemas.calc import CalcConfig


class PanchangRequest(BaseModel):
    date: Date = Field(description="local calendar date")
    utc_offset_seconds: int = Field(
        ge=-14 * 3600, le=14 * 3600, description="local clock offset from UTC on that date"
    )
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    config: CalcConfig = CalcConfig()

    @field_validator("date")
    @classmethod
    def in_ephemeris_range(cls, v: Date) -> Date:
        if not Date(1200, 1, 2) <= v <= Date(2399, 12, 30):
            raise ValueError("date must be within 1200-01-02 .. 2399-12-30 (ephemeris range)")
        return v


class Interval(BaseModel):
    start: datetime
    end: datetime


class ElementSpan(Interval):
    number: int


class KaranaSpan(ElementSpan):
    type: int = Field(
        description="1 Bava, 2 Balava, 3 Kaulava, 4 Taitila, 5 Gara, 6 Vanija, 7 Vishti, "
        "8 Shakuni, 9 Chatushpada, 10 Naga, 11 Kimstughna"
    )


class PanchangResponse(BaseModel):
    engine_version: str
    ephemeris_version: str
    config: CalcConfig
    date: Date
    vara: int = Field(description="weekday at sunrise, 1 = Sunday .. 7 = Saturday")
    sunrise: datetime
    sunset: datetime
    next_sunrise: datetime
    moonrise: datetime | None = Field(description="None when the Moon does not rise that date")
    moonset: datetime | None
    ayanamsha_value: float = Field(description="at sunrise")
    tithi: list[ElementSpan] = Field(
        description="1-15 Shukla, 16-30 Krishna; every tithi current between sunrise and next"
    )
    nakshatra: list[ElementSpan] = Field(description="Moon's nakshatra, 1 = Ashwini")
    yoga: list[ElementSpan] = Field(description="1 = Vishkambha .. 27 = Vaidhriti")
    karana: list[KaranaSpan] = Field(description="number 1..60 within the lunar month")
    rahu_kaal: Interval
    yamaganda: Interval
    gulika_kaal: Interval
    abhijit: Interval
