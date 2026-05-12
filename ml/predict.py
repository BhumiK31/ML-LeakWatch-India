"""Thin wrapper for single-row / on-demand scoring. Phase 2 API calls this."""

from __future__ import annotations

import numpy as np
import pandas as pd

from ml.config import FEATURE_COLUMNS
from ml.registry import ModelArtifact, load_latest
from ml.score import score_frame


def predict(scheme: str, features_df: pd.DataFrame) -> pd.DataFrame:
    artifact: ModelArtifact = load_latest(scheme)
    missing = set(FEATURE_COLUMNS) - set(features_df.columns)
    if missing:
        raise ValueError(f"predict() missing required feature columns: {sorted(missing)}")
    return score_frame(artifact, features_df)


def predict_one(scheme: str, row: dict) -> dict:
    df = pd.DataFrame([row])
    result = predict(scheme, df).iloc[0].to_dict()
    # Convert numpy scalars to plain Python for JSON-friendliness.
    return {k: (v.item() if hasattr(v, "item") else v) for k, v in result.items()}


__all__ = ["predict", "predict_one", "np"]
