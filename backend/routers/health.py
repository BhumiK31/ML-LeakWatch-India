from __future__ import annotations

from fastapi import APIRouter

from backend.config import get_settings
from backend.schemas import HealthOut
from ml.config import MODEL_VERSION

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthOut)
def health() -> HealthOut:
    settings = get_settings()
    return HealthOut(environment=settings.environment, model_version=MODEL_VERSION)
