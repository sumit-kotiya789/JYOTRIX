from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: Literal["ok", "error"]
    engine_version: str
    ephemeris_version: str
    ephe_files_present: bool
    ephe_problems: list[str]
