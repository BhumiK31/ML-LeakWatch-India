"""Feature drift monitoring (Phase 6.2).

Compares the current scored dataset's feature distributions against the
per-feature histogram baseline saved inside the model artifact
(``train_stats['feature_baseline']``).

Usage:
    python -m ml.drift --scheme MGNREGA [--threshold 1.0]

Exit code 0 if all features are within threshold, 1 if any feature drifts.
Prints a JSON report on stdout so it can be piped into a scheduler / alert.
"""

from __future__ import annotations

import argparse
import json
import logging
import sys

import numpy as np
import pandas as pd

from ml.config import FEATURE_COLUMNS, SCHEME_LIST
from ml.features import create_features
from ml.ingest import load_raw
from ml.join_external import join_external
from ml.preprocess import preprocess
from ml.registry import load_latest

logger = logging.getLogger("ml.drift")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")

DEFAULT_THRESHOLD = 1.0


def kl_divergence(p: np.ndarray, q: np.ndarray, eps: float = 1e-9) -> float:
    """Symmetric KL between two discrete distributions (bin counts).

    Both arrays must have the same shape. Counts are normalised to
    probabilities here, with ``eps`` added to avoid div-by-zero / log(0).
    """
    p = p.astype(float) + eps
    q = q.astype(float) + eps
    p = p / p.sum()
    q = q / q.sum()
    # Symmetric KL (Jensen—Shannon-like) — makes the threshold direction-agnostic.
    return float(0.5 * (np.sum(p * np.log(p / q)) + np.sum(q * np.log(q / p))))


def _current_features(scheme: str) -> pd.DataFrame:
    raw = load_raw(scheme)
    clean = preprocess(raw)
    enriched = join_external(clean)
    return create_features(enriched)


def check_drift(scheme: str, threshold: float = DEFAULT_THRESHOLD) -> dict:
    artifact = load_latest(scheme)
    baseline = artifact.train_stats.get("feature_baseline")
    if not baseline:
        raise RuntimeError(
            f"Model artifact for {scheme} has no feature_baseline. Retrain to populate it."
        )

    features = _current_features(scheme)
    report: dict[str, float] = {}
    breaches: list[str] = []

    for col in FEATURE_COLUMNS:
        entry = baseline.get(col)
        if not entry:
            continue
        edges = np.asarray(entry["bin_edges"], dtype=float)
        baseline_counts = np.asarray(entry["counts"], dtype=float)
        values = features[col].to_numpy(dtype=float)
        values = values[np.isfinite(values)]
        if values.size == 0:
            continue
        current_counts, _ = np.histogram(values, bins=edges)
        kl = kl_divergence(baseline_counts, current_counts)
        report[col] = kl
        if kl > threshold:
            breaches.append(col)

    return {
        "scheme": scheme,
        "model_version": artifact.version,
        "threshold": threshold,
        "kl_per_feature": report,
        "breaches": breaches,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--scheme", default="MGNREGA", choices=SCHEME_LIST)
    parser.add_argument("--threshold", type=float, default=DEFAULT_THRESHOLD)
    args = parser.parse_args()

    result = check_drift(args.scheme, threshold=args.threshold)
    sys.stdout.write(json.dumps(result, indent=2) + "\n")
    return 1 if result["breaches"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
