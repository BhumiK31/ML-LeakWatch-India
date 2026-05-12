from __future__ import annotations

import logging

from fastapi import APIRouter, HTTPException, Query

from backend.schemas import MethodologyResponse
from ml.config import ENSEMBLE_WEIGHTS, FEATURE_COLUMNS, MODEL_VERSION, SCORE_BANDS

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["methodology"])


@router.get("/methodology", response_model=MethodologyResponse)
def methodology() -> MethodologyResponse:
    return MethodologyResponse(
        model_version=MODEL_VERSION,
        feature_columns=FEATURE_COLUMNS,
        score_bands=[
            {"min": lo, "max": hi, "label": label} for lo, hi, label in SCORE_BANDS
        ],
        ensemble_weights=ENSEMBLE_WEIGHTS,
    )


@router.get("/methodology/drift")
def methodology_drift(
    scheme: str = Query("MGNREGA"),
    threshold: float = Query(1.0, gt=0),
) -> dict:
    """Per-feature distribution drift vs the training baseline.

    Reads the histogram baseline stored on the model artifact (populated by
    ``ml.train``) and compares it to the current preprocessed feature frame.
    Returns the JSON payload from ``ml.drift.check_drift`` directly.
    """
    from ml.drift import check_drift

    try:
        return check_drift(scheme, threshold=threshold)
    except FileNotFoundError as exc:
        raise HTTPException(404, f"Model artifact not found: {exc}") from exc
    except RuntimeError as exc:
        raise HTTPException(404, str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        logger.exception("drift check failed for %s", scheme)
        raise HTTPException(500, f"Drift check failed: {exc}") from exc
