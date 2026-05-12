"""Outcome labels + public precision@K metrics (Phase 6.2).

- ``POST /api/outcomes`` — record a ground-truth outcome for a flagged
  district-year.
- ``DELETE /api/outcomes/{id}`` — retract.
- ``GET /api/methodology/metrics`` — public: precision@100 per scheme, the
  single credibility-defining metric from Phase 6.2.
"""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.db import get_db
from backend.models import OutcomeLabel, Scheme, Score
from backend.schemas import (
    MetricsResponse,
    OutcomeLabelIn,
    OutcomeLabelOut,
    PrecisionAtK,
)
from backend.services.outcomes import precision_at_k
from ml.config import MODEL_VERSION

router = APIRouter(prefix="/api", tags=["outcomes"])


@router.post("/outcomes", response_model=OutcomeLabelOut)
def create_outcome(
    body: OutcomeLabelIn,
    db: Session = Depends(get_db),
) -> OutcomeLabelOut:
    if not db.get(Score, body.score_id):
        raise HTTPException(404, "Score not found")
    existing = db.scalar(
        select(OutcomeLabel).where(OutcomeLabel.score_id == body.score_id)
    )
    if existing:
        raise HTTPException(409, "Outcome already recorded for this score")
    label = OutcomeLabel(
        score_id=body.score_id,
        confirmed_anomalous=body.confirmed_anomalous,
        source_url=body.source_url,
        source_label=body.source_label,
        notes=body.notes,
    )
    db.add(label)
    db.commit()
    db.refresh(label)
    return OutcomeLabelOut.model_validate(label)


@router.delete(
    "/outcomes/{outcome_id}",
    status_code=204,
    response_class=Response,
)
def delete_outcome(outcome_id: int, db: Session = Depends(get_db)) -> Response:
    label = db.get(OutcomeLabel, outcome_id)
    if not label:
        raise HTTPException(404, "Outcome not found")
    db.delete(label)
    db.commit()
    return Response(status_code=204)


@router.get("/methodology/metrics", response_model=MetricsResponse)
def get_metrics(db: Session = Depends(get_db)) -> MetricsResponse:
    schemes = db.scalars(select(Scheme).where(Scheme.active == True)).all()  # noqa: E712
    rows: list[PrecisionAtK] = []
    for sch in schemes:
        for k in (100, 50, 20):
            result = precision_at_k(db, sch.slug, k=k)
            rows.append(PrecisionAtK(**result))

    drift: dict | None = None
    try:
        from ml.drift import check_drift

        drift = check_drift("MGNREGA", threshold=1.0)
    except Exception:  # noqa: BLE001 - drift is informational; don't block metrics
        drift = None

    return MetricsResponse(
        model_version=MODEL_VERSION,
        precision=rows,
        drift=drift,
        generated_at=datetime.now(timezone.utc),
    )
