from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.models import District, Score, Scheme, State
from backend.schemas import ScoreFilterResponse, ScoreRow
from backend.services import cache

router = APIRouter(prefix="/api", tags=["scores"])


@router.get("/scores", response_model=ScoreFilterResponse)
def filter_scores(
    scheme: str = Query("MGNREGA"),
    year: int | None = Query(None),
    state: str | None = Query(None),
    min_risk: float = Query(0.0, ge=0, le=100),
    limit: int = Query(1000, ge=1, le=5000),
    db: Session = Depends(get_db),
) -> ScoreFilterResponse:
    cache_key = f"scores:{scheme}:{year}:{state}:{min_risk}:{limit}"
    cached = cache.get(cache_key)
    if cached is not None:
        return cached

    q = (
        db.query(Score, District, State, Scheme)
        .join(District, District.id == Score.district_id)
        .join(State, State.id == District.state_id)
        .join(Scheme, Scheme.id == Score.scheme_id)
        .filter(Scheme.slug == scheme.upper())
        .filter(Score.risk_score >= min_risk)
    )
    if year is not None:
        q = q.filter(Score.year == year)
    if state:
        q = q.filter(State.name == state.upper())

    rows = q.order_by(Score.risk_score.desc()).limit(limit).all()

    items = [
        ScoreRow(
            district_id=d.id,
            district=d.name,
            state=st.name,
            year=sc.year,
            scheme=sch.slug,
            risk_score=sc.risk_score,
            band=sc.band,
            reason=sc.reason,
            model_version=sc.model_version,
        )
        for sc, d, st, sch in rows
    ]
    response = ScoreFilterResponse(total=len(items), items=items)
    cache.set(cache_key, response)
    return response
