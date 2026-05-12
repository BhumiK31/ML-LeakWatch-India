from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.models import District, Score, Scheme, YearlyData
from backend.schemas import TimeseriesPoint, TimeseriesResponse

router = APIRouter(prefix="/api", tags=["timeseries"])


def build_timeseries(db: Session, district_id: int, scheme: str) -> TimeseriesResponse:
    district = db.get(District, district_id)
    if not district:
        raise HTTPException(404, f"District {district_id} not found")
    scheme_row = db.query(Scheme).filter_by(slug=scheme.upper()).one_or_none()
    if not scheme_row:
        raise HTTPException(404, f"Scheme {scheme} not found")

    yearly = (
        db.query(YearlyData)
        .filter(
            YearlyData.district_id == district_id,
            YearlyData.scheme_id == scheme_row.id,
        )
        .all()
    )
    scores = (
        db.query(Score)
        .filter(Score.district_id == district_id, Score.scheme_id == scheme_row.id)
        .all()
    )
    score_by_year = {s.year: s for s in scores}

    all_years = sorted({*(y.year for y in yearly), *score_by_year.keys()})
    yearly_by_year = {y.year: y for y in yearly}

    points: list[TimeseriesPoint] = []
    for year in all_years:
        y = yearly_by_year.get(year)
        s = score_by_year.get(year)
        points.append(
            TimeseriesPoint(
                year=year,
                funds=float(y.funds) if y and y.funds is not None else None,
                households_worked=int(y.households_worked) if y and y.households_worked else None,
                risk_score=float(s.risk_score) if s else None,
                band=s.band if s else None,
            )
        )

    return TimeseriesResponse(
        district_id=district.id,
        district=district.name,
        state=district.state.name,
        scheme=scheme_row.slug,
        points=points,
    )


router_ts = APIRouter(prefix="/api", tags=["timeseries"])


@router_ts.get("/timeseries/{district_id}", response_model=TimeseriesResponse)
def get_timeseries(
    district_id: int,
    scheme: str = Query("MGNREGA"),
    db: Session = Depends(get_db),
) -> TimeseriesResponse:
    return build_timeseries(db, district_id, scheme)


router = router_ts
