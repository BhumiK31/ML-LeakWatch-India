from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.routers.timeseries import build_timeseries
from backend.schemas import ComparePayload

router = APIRouter(prefix="/api", tags=["compare"])


@router.get("/compare", response_model=ComparePayload)
def compare_districts(
    d1: int = Query(..., description="Left district id"),
    d2: int = Query(..., description="Right district id"),
    scheme: str = Query("MGNREGA"),
    db: Session = Depends(get_db),
) -> ComparePayload:
    left = build_timeseries(db, d1, scheme)
    right = build_timeseries(db, d2, scheme)
    return ComparePayload(scheme=scheme.upper(), left=left, right=right)
