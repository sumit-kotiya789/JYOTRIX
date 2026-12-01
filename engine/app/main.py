import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.api import v1
from app.core import ephemeris
from app.version import ENGINE_VERSION

log = logging.getLogger("jyotrix.engine")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    ephemeris.init()
    if problems := ephemeris.file_problems():
        log.error(
            "Swiss Ephemeris files not usable (%s). Run: python scripts/download_ephe.py",
            "; ".join(problems),
        )
    yield


app = FastAPI(
    title="jyotrix-engine",
    version=ENGINE_VERSION,
    license_info={"name": "AGPL-3.0-only", "identifier": "AGPL-3.0-only"},
    lifespan=lifespan,
)
app.include_router(v1.router, prefix="/v1")
