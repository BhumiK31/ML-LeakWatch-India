"""Outcome tracking + precision@K computation (Phase 6.2).

``precision@K`` = fraction of the top-K risk-scored district-years (for a
scheme, optionally filtered by year) that have an ``OutcomeLabel`` confirming
the flag. Unlabelled top-K rows do NOT count as false positives — they count
as "not yet known", so the denominator is the number of labelled rows within
the top-K, not K itself. This matches the Phase 6.2 definition.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models import OutcomeLabel, Scheme, Score


def precision_at_k(
    db: Session,
    scheme_slug: str,
    k: int = 100,
    year: int | None = None,
) -> dict:
    scheme = db.scalar(select(Scheme).where(Scheme.slug == scheme_slug))
    if not scheme:
        return {
            "scheme": scheme_slug,
            "year": year,
            "k": k,
            "labelled": 0,
            "confirmed": 0,
            "precision": None,
        }

    q = select(Score).where(Score.scheme_id == scheme.id)
    if year is not None:
        q = q.where(Score.year == year)
    q = q.order_by(Score.risk_score.desc()).limit(k)
    top = db.scalars(q).all()

    if not top:
        return {
            "scheme": scheme_slug,
            "year": year,
            "k": k,
            "labelled": 0,
            "confirmed": 0,
            "precision": None,
        }

    score_ids = [s.id for s in top]
    labels = db.scalars(
        select(OutcomeLabel).where(OutcomeLabel.score_id.in_(score_ids))
    ).all()
    labelled = len(labels)
    confirmed = sum(1 for lbl in labels if lbl.confirmed_anomalous)

    precision = (confirmed / labelled) if labelled else None
    return {
        "scheme": scheme_slug,
        "year": year,
        "k": k,
        "labelled": labelled,
        "confirmed": confirmed,
        "precision": precision,
    }
