"""Wraps the ml pipeline for live inference from CSV uploads."""

from __future__ import annotations

import io
from threading import Lock

import pandas as pd

from ml.config import FEATURE_COLUMNS, MODEL_VERSION
from ml.explain import explain_rows
from ml.features import create_features
from ml.ingest import _canonicalize_columns, validate_rows
from ml.join_external import join_external
from ml.preprocess import preprocess
from ml.registry import ModelArtifact, load_latest
from ml.score import score_frame

_lock = Lock()
_artifact_cache: dict[str, ModelArtifact] = {}


def get_artifact(scheme: str) -> ModelArtifact:
    scheme = scheme.upper()
    with _lock:
        if scheme not in _artifact_cache:
            _artifact_cache[scheme] = load_latest(scheme)
        return _artifact_cache[scheme]


def reload_artifact(scheme: str) -> None:
    with _lock:
        _artifact_cache.pop(scheme.upper(), None)


def model_version() -> str:
    return MODEL_VERSION


def score_uploaded_csv(csv_bytes: bytes, scheme: str = "MGNREGA") -> pd.DataFrame:
    """Parse raw MGNREGA-format CSV bytes, run the full ml pipeline, return scores."""
    try:
        raw = pd.read_csv(io.BytesIO(csv_bytes))
    except Exception as exc:
        raise ValueError(f"Could not parse CSV: {exc}") from exc

    raw = _canonicalize_columns(raw)
    raw["scheme"] = scheme
    raw = raw[["scheme", "year", "state", "district", "funds", "households_worked"]]
    validate_rows(raw)

    clean = preprocess(raw)
    enriched = join_external(clean)
    features = create_features(enriched)

    artifact = get_artifact(scheme)
    missing = set(FEATURE_COLUMNS) - set(features.columns)
    if missing:
        raise ValueError(f"Feature matrix missing columns: {sorted(missing)}")

    scored = score_frame(artifact, features)
    reasons = explain_rows(
        artifact, features[FEATURE_COLUMNS], scored["risk_score"].to_numpy()
    )
    scored["reason"] = reasons["reason"].values
    scored["shap_json"] = reasons["shap_json"].values
    scored["model_version"] = MODEL_VERSION
    return scored.sort_values("risk_score", ascending=False).reset_index(drop=True)
