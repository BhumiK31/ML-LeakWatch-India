from __future__ import annotations

import argparse
import logging

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.preprocessing import StandardScaler

from ml.config import (
    FEATURE_COLUMNS,
    MODEL_VERSION,
    RANDOM_SEED,
    SCHEME_LIST,
)
from ml.features import create_features
from ml.ingest import load_raw
from ml.join_external import join_external
from ml.preprocess import preprocess, time_split
from ml.registry import ModelArtifact, save

logger = logging.getLogger("ml.train")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")


def _prepare_training_frame(scheme: str) -> pd.DataFrame:
    raw = load_raw(scheme)
    clean = preprocess(raw)
    enriched = join_external(clean)
    return create_features(enriched)


def _select_active_features(train_df: pd.DataFrame) -> list[str]:
    """Drop columns that are constant on the training split.

    Several features (``fund_per_capita``, ``rainfall_adjusted_demand``,
    ``election_year_flag``) degrade to constants when their corresponding
    external dataset is absent. StandardScaler papers over zero variance
    silently — but the model then wastes capacity on a column that carries
    no information. Picking only varying columns at fit time gives a
    leaner, more honest feature matrix and is recorded in the artifact so
    score-time uses the same set.
    """
    active = [c for c in FEATURE_COLUMNS if train_df[c].std() > 0]
    dropped = [c for c in FEATURE_COLUMNS if c not in active]
    if dropped:
        logger.info(
            "Dropping %d constant feature(s) on train split: %s",
            len(dropped),
            dropped,
        )
    if not active:
        raise RuntimeError("No varying features on train split — cannot fit model.")
    return active


def _feature_matrix(df: pd.DataFrame, feature_columns: list[str]) -> np.ndarray:
    X = df[feature_columns].to_numpy(dtype=float)
    return np.nan_to_num(X, nan=0.0, posinf=0.0, neginf=0.0)


def train(scheme: str, version: str = MODEL_VERSION, contamination: float = 0.05) -> ModelArtifact:
    logger.info("Training for scheme=%s version=%s", scheme, version)
    features = _prepare_training_frame(scheme)

    train_df, test_df = time_split(features)
    logger.info("Train rows=%d test rows=%d", len(train_df), len(test_df))

    active_features = _select_active_features(train_df)
    X_train = _feature_matrix(train_df, active_features)

    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train)

    iforest = IsolationForest(
        n_estimators=200,
        contamination=contamination,
        random_state=RANDOM_SEED,
        n_jobs=-1,
    )
    iforest.fit(X_train_scaled)

    # LOF needs novelty=True to score unseen rows at predict time.
    lof = LocalOutlierFactor(n_neighbors=20, contamination=contamination, novelty=True, n_jobs=-1)
    lof.fit(X_train_scaled)

    if_raw = -iforest.score_samples(X_train_scaled)
    lof_raw = -lof.score_samples(X_train_scaled)

    # Per-feature histogram baseline for drift detection (see ml.drift).
    # Stored as {bin_edges, counts} so KL divergence can be computed against
    # a fresh histogram later without needing the training data on disk.
    feature_baseline: dict[str, dict] = {}
    for col in active_features:
        values = train_df[col].to_numpy(dtype=float)
        values = values[np.isfinite(values)]
        if values.size == 0:
            continue
        counts, edges = np.histogram(values, bins=20)
        feature_baseline[col] = {
            "bin_edges": edges.tolist(),
            "counts": counts.tolist(),
            "mean": float(values.mean()),
            "std": float(values.std()),
        }

    train_stats = {
        "iforest_min": float(if_raw.min()),
        "iforest_max": float(if_raw.max()),
        "lof_min": float(lof_raw.min()),
        "lof_max": float(lof_raw.max()),
        "n_train": int(len(train_df)),
        "train_year_range": [int(train_df["year"].min()), int(train_df["year"].max())],
        "feature_baseline": feature_baseline,
        "dropped_features": [c for c in FEATURE_COLUMNS if c not in active_features],
    }

    artifact = ModelArtifact(
        scheme=scheme,
        version=version,
        feature_columns=active_features,
        models={
            "scaler": scaler,
            "isolation_forest": iforest,
            "lof": lof,
        },
        train_stats=train_stats,
    )
    path = save(artifact)
    logger.info("Saved artifact to %s", path)
    return artifact


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--scheme", default="MGNREGA", choices=SCHEME_LIST)
    parser.add_argument("--version", default=MODEL_VERSION)
    parser.add_argument("--contamination", type=float, default=0.05)
    args = parser.parse_args()
    train(args.scheme, version=args.version, contamination=args.contamination)


if __name__ == "__main__":
    main()
