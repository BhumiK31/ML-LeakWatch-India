from __future__ import annotations

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from backend.config import get_settings


class Base(DeclarativeBase):
    pass


_settings = get_settings()

_connect_args: dict = {}
if _settings.database_url.startswith("sqlite"):
    _connect_args["check_same_thread"] = False

engine = create_engine(
    _settings.database_url,
    connect_args=_connect_args,
    future=True,
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)


def get_db() -> Iterator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    from backend import models  # noqa: F401 - register models

    Base.metadata.create_all(bind=engine)
    _apply_lightweight_migrations()


def _apply_lightweight_migrations() -> None:
    """Idempotently add columns introduced after initial table creation.

    SQLAlchemy's ``create_all`` only creates missing tables, so columns added
    later need an explicit ALTER. Kept narrow on purpose; for anything beyond
    additive column changes use Alembic.
    """
    import sqlalchemy as sa

    insp = sa.inspect(engine)
    additions: dict[str, list[tuple[str, str]]] = {
        "api_keys": [
            ("prefix", "VARCHAR(16) DEFAULT 'lw_pk_'"),
            ("tier", "VARCHAR(16) DEFAULT 'free'"),
            ("revoked", "BOOLEAN DEFAULT 0"),
            ("daily_quota", "INTEGER DEFAULT 1000"),
            ("used_today", "INTEGER DEFAULT 0"),
            ("quota_window_start", "DATETIME"),
        ],
    }
    with engine.begin() as conn:
        for table, cols in additions.items():
            if table not in insp.get_table_names():
                continue
            existing = {c["name"] for c in insp.get_columns(table)}
            for name, ddl in cols:
                if name not in existing:
                    conn.exec_driver_sql(f"ALTER TABLE {table} ADD COLUMN {name} {ddl}")
