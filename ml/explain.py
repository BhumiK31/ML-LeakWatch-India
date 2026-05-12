from __future__ import annotations

import json
import logging
from functools import lru_cache
from pathlib import Path

import numpy as np
import pandas as pd
import yaml

from ml.registry import ModelArtifact

logger = logging.getLogger("ml.explain")

TEMPLATES_PATH = Path(__file__).parent / "reason_templates.yaml"
TOP_K = 3
FLAG_THRESHOLD = 31  # Moderate+; see SCORE_BANDS


@lru_cache(maxsize=1)
def _templates() -> dict:
    with open(TEMPLATES_PATH) as f:
        return yaml.safe_load(f) or {}


def _render(feature: str, value: float, direction: str) -> str:
    tmpl = _templates().get(feature, {}).get(direction, "")
    if not tmpl:
        return ""
    return tmpl.format(value=value, value_pct=value * 100)


def _top_contributions(
    shap_values: np.ndarray, feature_columns: list[str], k: int = TOP_K
) -> list[tuple[str, float]]:
    idx = np.argsort(-np.abs(shap_values))[:k]
    return [(feature_columns[i], float(shap_values[i])) for i in idx]


def _build_reason(top: list[tuple[str, float]], row_values: pd.Series) -> str:
    phrases: list[str] = []
    for feat, contrib in top:
        direction = "high" if contrib > 0 else "low"
        phrase = _render(feat, float(row_values[feat]), direction)
        if phrase:
            phrases.append(phrase)
    return " ".join(phrases).strip()


def explain_rows(
    artifact: ModelArtifact,
    feature_df: pd.DataFrame,
    risk_scores: np.ndarray,
) -> pd.DataFrame:
    """Return (reason, shap_json) per row, aligned to feature_df.

    SHAP runs only for rows at or above FLAG_THRESHOLD — it's the expensive
    part and low-risk rows don't need an explanation.
    """
    out_reasons = [""] * len(feature_df)
    out_shap = ["{}"] * len(feature_df)

    flagged_mask = risk_scores >= FLAG_THRESHOLD
    if not flagged_mask.any():
        return pd.DataFrame({"reason": out_reasons, "shap_json": out_shap})

    try:
        import shap
    except ImportError:
        logger.warning("shap not installed — using raw-value heuristic reasons")
        return _fallback_reasons(feature_df, risk_scores, flagged_mask)

    scaler = artifact.models["scaler"]
    iforest = artifact.models["isolation_forest"]
    feature_columns = artifact.feature_columns

    X = np.nan_to_num(feature_df[feature_columns].to_numpy(dtype=float))
    X_scaled = scaler.transform(X)

    explainer = shap.TreeExplainer(iforest)
    flagged_idx = np.where(flagged_mask)[0]
    shap_vals = explainer.shap_values(X_scaled[flagged_idx])
    if isinstance(shap_vals, list):
        shap_vals = shap_vals[0]

    # TreeExplainer on IF returns values where higher = more normal. Flip so
    # positive contributions push toward "anomalous".
    shap_vals = -shap_vals

    for local_i, row_i in enumerate(flagged_idx):
        top = _top_contributions(shap_vals[local_i], feature_columns)
        out_reasons[row_i] = _build_reason(top, feature_df.iloc[row_i])
        out_shap[row_i] = json.dumps({f: round(v, 4) for f, v in top})

    return pd.DataFrame({"reason": out_reasons, "shap_json": out_shap})


def _fallback_reasons(
    feature_df: pd.DataFrame, risk_scores: np.ndarray, flagged_mask: np.ndarray
) -> pd.DataFrame:
    reasons = [""] * len(feature_df)
    shap_jsons = ["{}"] * len(feature_df)
    cols = [
        c
        for c in (
            "fund_zscore",
            "fund_growth_yoy",
            "fund_growth_ratio",
            "neighbor_deviation",
            "sudden_jump",
        )
        if c in feature_df.columns
    ]

    for i in np.where(flagged_mask)[0]:
        row = feature_df.iloc[i]
        ranked = sorted(cols, key=lambda c: -abs(float(row[c])))[:TOP_K]
        top = [(c, float(row[c])) for c in ranked]
        reasons[i] = _build_reason(top, row)
        shap_jsons[i] = json.dumps({c: round(v, 4) for c, v in top})

    return pd.DataFrame({"reason": reasons, "shap_json": shap_jsons})
