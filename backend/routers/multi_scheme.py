"""Multi-scheme view per district — combined risk across all active schemes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.models import District, Scheme
from backend.routers.timeseries import build_timeseries
from backend.schemas import MultiSchemeOut, MultiSchemeSeries

router = APIRouter(prefix="/api/districts", tags=["districts"])


@router.get("/{district_id}/all-schemes", response_model=MultiSchemeOut)
def get_all_schemes(district_id: int, db: Session = Depends(get_db)) -> MultiSchemeOut:
    district = db.get(District, district_id)
    if not district:
        raise HTTPException(404, "District not found")

    series: list[MultiSchemeSeries] = []
    risk_values: list[float] = []
    for scheme in db.query(Scheme).filter_by(active=True).order_by(Scheme.slug).all():
        try:
            ts = build_timeseries(db, district_id, scheme.slug)
        except HTTPException:
            continue
        if not any(p.funds is not None or p.risk_score is not None for p in ts.points):
            continue
        series.append(MultiSchemeSeries(scheme=scheme.slug, points=ts.points))
        latest = next(
            (p for p in reversed(ts.points) if p.risk_score is not None),
            None,
        )
        if latest and latest.risk_score is not None:
            risk_values.append(float(latest.risk_score))

    combined = sum(risk_values) / len(risk_values) if risk_values else None
    return MultiSchemeOut(
        district_id=district.id,
        district=district.name,
        state=district.state.name,
        combined_risk=combined,
        series=series,
    )
