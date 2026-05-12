from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.schemas import StoryBriefOut
from backend.services.story_brief import build_brief_payload, render_brief_pdf

router = APIRouter(prefix="/api/brief", tags=["story-brief"])


@router.get("/{district_id}", response_model=StoryBriefOut)
def get_brief(
    district_id: int,
    scheme: str = Query("MGNREGA"),
    year: int | None = Query(None),
    db: Session = Depends(get_db),
) -> StoryBriefOut:
    brief = build_brief_payload(db, district_id, scheme, year)
    if not brief:
        raise HTTPException(404, "District or scheme not found")
    return StoryBriefOut(**brief.__dict__)


@router.get("/{district_id}/pdf")
def get_brief_pdf(
    district_id: int,
    scheme: str = Query("MGNREGA"),
    year: int | None = Query(None),
    db: Session = Depends(get_db),
) -> Response:
    brief = build_brief_payload(db, district_id, scheme, year)
    if not brief:
        raise HTTPException(404, "District or scheme not found")
    pdf = render_brief_pdf(brief)
    name = brief.district.lower().replace(" ", "-")
    headers = {
        "content-disposition": f'attachment; filename="story-brief-{name}-{brief.year or "all"}.pdf"',
    }
    return Response(content=pdf, media_type="application/pdf", headers=headers)
