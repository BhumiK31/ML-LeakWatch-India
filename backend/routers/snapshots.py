"""Shareable snapshots — short URL pointers to a district + year view."""

from __future__ import annotations

import secrets

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.models import District, Score, Snapshot
from backend.schemas import SnapshotCreateIn, SnapshotOut

router = APIRouter(prefix="/api/snapshots", tags=["snapshots"])


def _make_slug(db: Session) -> str:
    for _ in range(5):
        slug = secrets.token_urlsafe(6).replace("-", "").replace("_", "")[:8].lower()
        if not db.query(Snapshot).filter_by(slug=slug).first():
            return slug
    raise HTTPException(500, "Could not allocate snapshot slug")


@router.post("", response_model=SnapshotOut)
def create_snapshot(body: SnapshotCreateIn, db: Session = Depends(get_db)) -> SnapshotOut:
    district = db.get(District, body.district_id)
    if not district:
        raise HTTPException(404, "District not found")
    score_q = db.query(Score).filter(Score.district_id == body.district_id)
    if body.year is not None:
        score_q = score_q.filter(Score.year == body.year)
    score = score_q.order_by(Score.year.desc()).first()

    slug = _make_slug(db)
    title = f"{district.name}, {district.state.name}"
    if score:
        title += f" — risk {score.risk_score:.0f}/100"
    snap = Snapshot(
        slug=slug,
        district_id=district.id,
        year=body.year or (score.year if score else None),
        title=title,
        risk_score=float(score.risk_score) if score else None,
        band=score.band if score else None,
    )
    db.add(snap)
    db.commit()
    db.refresh(snap)
    return SnapshotOut.model_validate(snap)


@router.get("/{slug}", response_model=SnapshotOut)
def get_snapshot(slug: str, db: Session = Depends(get_db)) -> SnapshotOut:
    snap = db.query(Snapshot).filter_by(slug=slug).one_or_none()
    if not snap:
        raise HTTPException(404, "Snapshot not found")
    return SnapshotOut.model_validate(snap)
