from __future__ import annotations

import argparse
import json
import logging

import numpy as np
import pandas as pd

from ml.config import (
    ENSEMBLE_WEIGHTS,
    FEATURE_COLUMNS,
    ID_COLS,
    PROCESSED_DIR,
    SCHEME_LIST,
    SCORE_BANDS,
)
from ml.explain import explain_rows
from ml.features import create_features
from ml.ingest import load_raw
from ml.join_external import join_external
from ml.preprocess import preprocess
from ml.registry import ModelArtifact, load_latest

logger = logging.getLogger("ml.score")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")


def _normalize(raw: np.ndarray, lo: float, hi: float) -> np.ndarray:
    if hi - lo < 1e-9:
        return np.zeros_like(raw)
    scaled = (raw - lo) / (hi - lo)
    return np.clip(scaled, 0.0, 1.0)


def _band(score: float) -> str:
    for lo, hi, label in SCORE_BANDS:
        if lo <= score <= hi:
            return label
    return "Unknown"


def _feature_matrix(df: pd.DataFrame, feature_columns: list[str]) -> np.ndarray:
    X = df[feature_columns].to_numpy(dtype=float)
    return np.nan_to_num(X, nan=0.0, posinf=0.0, neginf=0.0)


def score_frame(artifact: ModelArtifact, features_df: pd.DataFrame) -> pd.DataFrame:
    X = _feature_matrix(features_df, artifact.feature_columns)
    scaler = artifact.models["scaler"]
    X_scaled = scaler.transform(X)

    if_raw = -artifact.models["isolation_forest"].score_samples(X_scaled)
    lof_raw = -artifact.models["lof"].score_samples(X_scaled)

    stats = artifact.train_stats
    if_norm = _normalize(if_raw, stats["iforest_min"], stats["iforest_max"])
    lof_norm = _normalize(lof_raw, stats["lof_min"], stats["lof_max"])

    # Autoencoder not shipped in v0.1 — redistribute its weight over the
    # remaining models so the ensemble is still a proper weighted average.
    w_if = ENSEMBLE_WEIGHTS["isolation_forest"]
    w_lof = ENSEMBLE_WEIGHTS["lof"]
    total = w_if + w_lof
    blend = (w_if * if_norm + w_lof * lof_norm) / total

    # Map blend → percentile rank within this scoring run, so the SCORE_BANDS
    # cutoffs (Low/Moderate/High/Critical) fire as designed regardless of how
    # the raw ensemble distribution shifts year-to-year. Without this, the
    # blend min/max from training compresses test-set scores into a narrow
    # range and the top bands never trigger.
    if len(blend) > 1:
        ranks = np.argsort(np.argsort(blend))
        percentile = ranks / (len(blend) - 1)
        risk_score = np.round(percentile * 100).astype(int)
    else:
        risk_score = np.round(blend * 100).astype(int)

    out = features_df[ID_COLS].copy()
    out["risk_score"] = risk_score
    out["band"] = [_band(s) for s in risk_score]
    out["iforest_score"] = if_norm
    out["lof_score"] = lof_norm
    return out


def score(
    scheme: str,
    year: int | None = None,
    write_csv: bool = True,
    explain: bool = True,
) -> pd.DataFrame:
    artifact = load_latest(scheme)

    raw = load_raw(scheme)
    clean = preprocess(raw)
    enriched = join_external(clean)
    features = create_features(enriched)

    if year is not None:
        features = features[features["year"] == year].copy()
        if features.empty:
            raise ValueError(f"No rows found for scheme={scheme} year={year}")

    scores = score_frame(artifact, features)

    if explain:
        reasons = explain_rows(
            artifact, features[FEATURE_COLUMNS], scores["risk_score"].to_numpy()
        )
        scores["reason"] = reasons["reason"].values
        scores["shap_json"] = reasons["shap_json"].values
    else:
        scores["reason"] = ""
        scores["shap_json"] = json.dumps({})

    scores = scores.sort_values("risk_score", ascending=False).reset_index(drop=True)

    if write_csv:
        PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
        suffix = f"-{year}" if year is not None else ""
        out_path = PROCESSED_DIR / f"scores-{scheme.lower()}{suffix}.csv"
        scores.to_csv(out_path, index=False)
        logger.info("Wrote %d rows to %s", len(scores), out_path)

    return scores


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--scheme", default="MGNREGA", choices=SCHEME_LIST)
    parser.add_argument("--year", type=int, default=None)
    parser.add_argument("--no-explain", action="store_true")
    parser.add_argument("--no-csv", action="store_true")
    args = parser.parse_args()
    score(
        args.scheme,
        year=args.year,
        write_csv=not args.no_csv,
        explain=not args.no_explain,
    )


if __name__ == "__main__":
    main()
