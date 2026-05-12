from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    # ``model_path`` collides with pydantic v2's default ``model_*`` protected
    # namespace and raises a startup warning. We genuinely want the name, so
    # opt out of the namespace check.
    model_config = SettingsConfigDict(
        env_file=".env", extra="ignore", protected_namespaces=("settings_",)
    )

    app_name: str = "LeakWatch API"
    environment: str = "dev"

    database_url: str = f"sqlite:///{PROJECT_ROOT / 'backend' / 'leakwatch.db'}"

    frontend_url: str = "http://localhost:3000"
    cors_origins: list[str] = [
        "http://localhost:3000",
        "http://localhost:5173",
    ]

    rate_limit_anon: str = "60/minute"
    rate_limit_auth: str = "600/minute"

    cache_ttl_seconds: int = 600
    upload_max_bytes: int = 10 * 1024 * 1024

    model_path: Path = PROJECT_ROOT / "ml" / "artifacts"
    scores_seed_csv: Path = PROJECT_ROOT / "data" / "processed" / "scores-mgnrega-2026.csv"


@lru_cache
def get_settings() -> Settings:
    return Settings()
