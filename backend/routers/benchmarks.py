from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.schemas import BenchmarkOut
from backend.services.benchmarks import benchmarks_for_district

router = APIRouter(prefix="/api/benchmarks", tags=["benchmarks"])


@router.get("/{district_id}", response_model=list[BenchmarkOut])
def get_benchmarks(
    district_id: int,
    scheme: str = Query("MGNREGA"),
    db: Session = Depends(get_db),
) -> list[BenchmarkOut]:
    rows = benchmarks_for_district(db, district_id, scheme)
    return [BenchmarkOut(**r.__dict__) for r in rows]
