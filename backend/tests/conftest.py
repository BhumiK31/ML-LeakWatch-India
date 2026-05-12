from __future__ import annotations

import os
import tempfile
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker


@pytest.fixture(scope="session", autouse=True)
def _set_env() -> Iterator[None]:
    """Point the app at an ephemeral sqlite DB before imports."""
    tmp_db = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
    tmp_db.close()
    os.environ["DATABASE_URL"] = f"sqlite:///{tmp_db.name}"
    os.environ["RATE_LIMIT_ANON"] = "10000/minute"
    os.environ["RATE_LIMIT_AUTH"] = "10000/minute"
    yield
    try:
        os.unlink(tmp_db.name)
    except FileNotFoundError:
        pass


@pytest.fixture(scope="session")
def app_client() -> Iterator[TestClient]:
    # Import here so env vars are read first.
    from backend.config import get_settings
    get_settings.cache_clear()

    from backend import db as db_module
    from backend import models  # noqa: F401
    from backend.config import get_settings as _gs

    settings = _gs()
    engine = create_engine(
        settings.database_url, connect_args={"check_same_thread": False}, future=True
    )
    db_module.engine = engine
    db_module.SessionLocal = sessionmaker(
        bind=engine, autoflush=False, autocommit=False, expire_on_commit=False
    )

    from backend.db import Base
    Base.metadata.create_all(bind=engine)

    from backend.main import create_app

    app = create_app()
    with TestClient(app) as client:
        yield client


@pytest.fixture()
def seeded_db(app_client: TestClient) -> TestClient:
    """Seed minimal fixture data directly via the session."""
    from backend.db import SessionLocal
    from backend.models import District, Score, Scheme, State, YearlyData

    with SessionLocal() as db:
        if db.query(Scheme).count() == 0:
            scheme = Scheme(slug="MGNREGA", name="MGNREGA", active=True)
            db.add(scheme)
            db.flush()
            state = State(code="MH", name="MAHARASHTRA")
            db.add(state)
            db.flush()
            d1 = District(state_id=state.id, name="BEED", population=1000000)
            d2 = District(state_id=state.id, name="PUNE", population=9000000)
            db.add_all([d1, d2])
            db.flush()
            for year in (2024, 2025, 2026):
                db.add(
                    YearlyData(
                        scheme_id=scheme.id,
                        district_id=d1.id,
                        year=year,
                        funds=1_000_000.0 * year,
                        households_worked=50_000,
                    )
                )
                db.add(
                    YearlyData(
                        scheme_id=scheme.id,
                        district_id=d2.id,
                        year=year,
                        funds=500_000.0 * year,
                        households_worked=25_000,
                    )
                )
            db.add(
                Score(
                    scheme_id=scheme.id,
                    district_id=d1.id,
                    year=2026,
                    risk_score=78.0,
                    band="High",
                    model_version="0.1.0",
                    reason="High funds with low household growth",
                )
            )
            db.add(
                Score(
                    scheme_id=scheme.id,
                    district_id=d2.id,
                    year=2026,
                    risk_score=30.0,
                    band="Low",
                    model_version="0.1.0",
                )
            )
            db.commit()
    return app_client
