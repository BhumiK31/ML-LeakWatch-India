from __future__ import annotations

import io

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.models import District, Score, Scheme, State
from backend.schemas import LeaderboardEntry

router = APIRouter(prefix="/api", tags=["leaderboard"])


@router.get("/leaderboard", response_model=list[LeaderboardEntry])
def leaderboard(
    n: int = Query(50, ge=1, le=2000),
    limit: int | None = Query(None, ge=1, le=2000),
    scheme: str = Query("MGNREGA"),
    year: int | None = Query(None),
    state: str | None = Query(None),
    band: str | None = Query(None),
    min_risk: float | None = Query(None, ge=0, le=100),
    q: str | None = Query(None, description="Search by district name"),
    sort: str = Query("risk_desc", pattern="^(risk_desc|risk_asc|name_asc|name_desc|state_asc)$"),
    db: Session = Depends(get_db),
) -> list[LeaderboardEntry]:
    effective_limit = limit if limit is not None else n
    query = (
        db.query(Score, District, State, Scheme)
        .join(District, District.id == Score.district_id)
        .join(State, State.id == District.state_id)
        .join(Scheme, Scheme.id == Score.scheme_id)
        .filter(Scheme.slug == scheme.upper())
    )
    if year is not None:
        query = query.filter(Score.year == year)
    if state:
        query = query.filter(State.name == state.upper())
    if band:
        query = query.filter(Score.band == band)
    if min_risk is not None:
        query = query.filter(Score.risk_score >= min_risk)
    if q:
        like = f"%{q.upper()}%"
        query = query.filter(District.name.ilike(like))

    if sort == "risk_asc":
        order = Score.risk_score.asc()
    elif sort == "name_asc":
        order = District.name.asc()
    elif sort == "name_desc":
        order = District.name.desc()
    elif sort == "state_asc":
        order = State.name.asc()
    else:
        order = Score.risk_score.desc()

    if sort == "risk_desc":
        rank_order = Score.risk_score.desc()
    else:
        rank_order = Score.risk_score.desc()

    all_rows = query.order_by(rank_order).all()
    rank_map: dict[tuple[int, int, int], int] = {}
    for i, (sc, d, _st, sch) in enumerate(all_rows):
        rank_map[(d.id, sc.year, sch.id)] = i + 1

    rows = query.order_by(order).limit(effective_limit).all()
    return [
        LeaderboardEntry(
            rank=rank_map.get((d.id, sc.year, sch.id), 0),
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


@router.get("/leaderboard.csv")
def leaderboard_csv(
    n: int = Query(500, ge=1, le=5000),
    limit: int | None = Query(None, ge=1, le=5000),
    scheme: str = Query("MGNREGA"),
    year: int | None = Query(None),
    state: str | None = Query(None),
    band: str | None = Query(None),
    min_risk: float | None = Query(None, ge=0, le=100),
    q: str | None = Query(None),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    """CSV export of the leaderboard, with the same filters as the JSON route."""
    effective_limit = limit if limit is not None else n
    query = (
        db.query(Score, District, State, Scheme)
        .join(District, District.id == Score.district_id)
        .join(State, State.id == District.state_id)
        .join(Scheme, Scheme.id == Score.scheme_id)
        .filter(Scheme.slug == scheme.upper())
    )
    if year is not None:
        query = query.filter(Score.year == year)
    if state:
        query = query.filter(State.name == state.upper())
    if band:
        query = query.filter(Score.band == band)
    if min_risk is not None:
        query = query.filter(Score.risk_score >= min_risk)
    if q:
        like = f"%{q.upper()}%"
        query = query.filter(District.name.ilike(like))

    rows = query.order_by(Score.risk_score.desc()).limit(effective_limit).all()

    buf = io.StringIO()
    buf.write("rank,scheme,year,state,district,risk_score,band,reason,model_version\n")
    for i, (sc, d, st, sch) in enumerate(rows, start=1):
        reason = (sc.reason or "").replace('"', '""')
        buf.write(
            f'{i},{sch.slug},{sc.year},"{st.name}","{d.name}",{sc.risk_score:.2f},'
            f'{sc.band},"{reason}",{sc.model_version}\n'
        )
    buf.seek(0)
    headers = {
        "content-disposition": (
            f'attachment; filename="leaderboard-{scheme.lower()}'
            f'{f"-{year}" if year else ""}.csv"'
        )
    }
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv", headers=headers)
