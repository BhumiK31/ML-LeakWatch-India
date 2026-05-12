from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.models import District, Score, State
from backend.schemas import (
    DistrictDetail,
    DistrictList,
    DistrictSummary,
    ScoreOut,
    ShapFactor,
)

router = APIRouter(prefix="/api", tags=["districts"])


def _latest_score(db: Session, district_id: int) -> Score | None:
    return (
        db.query(Score)
        .filter(Score.district_id == district_id)
        .order_by(Score.year.desc())
        .first()
    )


def _top_factors(shap_json: str | None) -> list[ShapFactor]:
    """Parse the ``Score.shap_json`` blob into ranked ShapFactor objects.

    The training pipeline stores ``{feature: contribution}`` (already top-K,
    already sorted at write time). We re-rank defensively in case the blob
    came from an older artifact.
    """
    if not shap_json:
        return []
    try:
        data = json.loads(shap_json)
    except (TypeError, ValueError):
        return []
    if not isinstance(data, dict) or not data:
        return []
    items = sorted(data.items(), key=lambda kv: -abs(float(kv[1])))
    out: list[ShapFactor] = []
    for k, v in items:
        try:
            contribution = float(v)
        except (TypeError, ValueError):
            continue
        out.append(ShapFactor(feature=str(k), value=contribution, contribution=contribution))
    return out


def _score_out(score: Score | None) -> ScoreOut | None:
    if not score:
        return None
    return ScoreOut(
        year=score.year,
        risk_score=score.risk_score,
        band=score.band,
        reason=score.reason,
        top_factors=_top_factors(score.shap_json),
        model_version=score.model_version,
        computed_at=score.computed_at,
    )


@router.get("/districts", response_model=DistrictList)
def list_districts(
    state: str | None = Query(None, description="Filter by state name"),
    page: int = Query(1, ge=1),
    per_page: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
) -> DistrictList:
    q = db.query(District).join(State, State.id == District.state_id)
    if state:
        q = q.filter(State.name == state.upper())

    total = q.with_entities(func.count(District.id)).scalar() or 0
    rows = (
        q.order_by(State.name, District.name)
        .limit(per_page)
        .offset((page - 1) * per_page)
        .all()
    )

    items: list[DistrictSummary] = []
    for d in rows:
        items.append(
            DistrictSummary(
                id=d.id,
                name=d.name,
                state=d.state.name,
                population=d.population,
                latest_score=_score_out(_latest_score(db, d.id)),
            )
        )
    return DistrictList(total=total, page=page, per_page=per_page, items=items)


@router.get("/districts/{district_id}", response_model=DistrictDetail)
def get_district(district_id: int, db: Session = Depends(get_db)) -> DistrictDetail:
    d = db.get(District, district_id)
    if not d:
        raise HTTPException(404, "District not found")
    history = (
        db.query(Score)
        .filter(Score.district_id == district_id)
        .order_by(Score.year.asc())
        .all()
    )
    return DistrictDetail(
        id=d.id,
        name=d.name,
        state=d.state.name,
        population=d.population,
        geometry=json.loads(d.geometry) if d.geometry else None,
        latest_score=_score_out(history[-1]) if history else None,
        history=[
            ScoreOut(
                year=s.year,
                risk_score=s.risk_score,
                band=s.band,
                reason=s.reason,
                top_factors=_top_factors(s.shap_json),
                model_version=s.model_version,
                computed_at=s.computed_at,
            )
            for s in history
        ],
    )
