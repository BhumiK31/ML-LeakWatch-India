from __future__ import annotations

import io

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response, StreamingResponse
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.models import District, Score, Scheme, State, YearlyData
from backend.services.report_gen import render_district_pdf

router = APIRouter(prefix="/api/export", tags=["export"])


@router.get("/pdf/{district_id}")
def export_pdf(district_id: int, db: Session = Depends(get_db)) -> Response:
    district = db.get(District, district_id)
    if not district:
        raise HTTPException(404, "District not found")
    scores = db.query(Score).filter(Score.district_id == district_id).all()
    yearly = db.query(YearlyData).filter(YearlyData.district_id == district_id).all()
    scheme_name = "MGNREGA"
    if scores:
        scheme = db.get(Scheme, scores[0].scheme_id)
        if scheme:
            scheme_name = scheme.name

    pdf_bytes = render_district_pdf(district, district.state, scheme_name, scores, yearly)
    headers = {
        "content-disposition": f'attachment; filename="leakwatch-{district.name}-{district.id}.pdf"'
    }
    return Response(content=pdf_bytes, media_type="application/pdf", headers=headers)


@router.get("/csv")
def export_csv(
    scheme: str = Query("MGNREGA"),
    year: int | None = Query(None),
    db: Session = Depends(get_db),
) -> StreamingResponse:
    q = (
        db.query(Score, District, State, Scheme)
        .join(District, District.id == Score.district_id)
        .join(State, State.id == District.state_id)
        .join(Scheme, Scheme.id == Score.scheme_id)
        .filter(Scheme.slug == scheme.upper())
    )
    if year is not None:
        q = q.filter(Score.year == year)

    rows = q.order_by(Score.risk_score.desc()).all()
    buf = io.StringIO()
    buf.write("scheme,year,state,district,risk_score,band,reason,model_version\n")
    for sc, d, st, sch in rows:
        reason = (sc.reason or "").replace(",", ";").replace("\n", " ")
        buf.write(
            f"{sch.slug},{sc.year},{st.name},{d.name},{sc.risk_score:.2f},"
            f"{sc.band},{reason},{sc.model_version}\n"
        )
    buf.seek(0)
    headers = {
        "content-disposition": (
            f'attachment; filename="scores-{scheme.lower()}'
            f'{f"-{year}" if year else ""}.csv"'
        )
    }
    return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv", headers=headers)
