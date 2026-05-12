from __future__ import annotations

import json
import pickle
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from ml.config import MODEL_DIR, MODEL_VERSION


@dataclass
class ModelArtifact:
    scheme: str
    version: str
    feature_columns: list[str]
    models: dict[str, Any]  # {"isolation_forest": ..., "lof": ..., "scaler": ...}
    train_stats: dict[str, Any] = field(default_factory=dict)
    created_at: str = field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


def artifact_path(scheme: str, version: str = MODEL_VERSION) -> Path:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    return MODEL_DIR / f"leakwatch-{scheme.lower()}-v{version}.pkl"


def save(artifact: ModelArtifact) -> Path:
    path = artifact_path(artifact.scheme, artifact.version)
    with open(path, "wb") as f:
        pickle.dump(artifact, f)

    meta_path = path.with_suffix(".json")
    with open(meta_path, "w") as f:
        json.dump(
            {
                "scheme": artifact.scheme,
                "version": artifact.version,
                "feature_columns": artifact.feature_columns,
                "train_stats": artifact.train_stats,
                "created_at": artifact.created_at,
                "pickle": path.name,
            },
            f,
            indent=2,
        )
    return path


def load_latest(scheme: str) -> ModelArtifact:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    candidates = sorted(MODEL_DIR.glob(f"leakwatch-{scheme.lower()}-v*.pkl"))
    if not candidates:
        raise FileNotFoundError(
            f"No model artifact found for scheme={scheme} in {MODEL_DIR}. Run `python -m ml.train --scheme {scheme}` first."
        )
    with open(candidates[-1], "rb") as f:
        return pickle.load(f)
