from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from backend.config import get_settings
from backend.db import init_db
from backend.middleware.logging import RequestIdLoggingMiddleware
from backend.middleware.rate_limit import limiter
from backend.routers import (
    benchmarks,
    compare,
    districts,
    export,
    health,
    hotspots,
    leaderboard,
    methodology,
    multi_scheme,
    outcomes,
    rti,
    schemes,
    scores,
    snapshots,
    states,
    story_brief,
    timeseries,
    upload,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="0.2.0",
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
        lifespan=lifespan,
    )

    app.state.limiter = limiter
    app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["x-request-id", "x-dataset-id", "x-rows-scored"],
    )
    app.add_middleware(RequestIdLoggingMiddleware)

    for router in [
        health.router,
        schemes.router,
        states.router,
        districts.router,
        scores.router,
        leaderboard.router,
        timeseries.router,
        compare.router,
        methodology.router,
        upload.router,
        export.router,
        story_brief.router,
        rti.router,
        benchmarks.router,
        hotspots.router,
        snapshots.router,
        multi_scheme.router,
        outcomes.router,
    ]:
        app.include_router(router)

    return app


app = create_app()
