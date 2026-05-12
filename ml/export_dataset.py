"""Annual open-data export (Phase 6.6).

Bundles all computed scores plus the corresponding engineered features into a
single zip suitable for Zenodo. Included files:

- ``scores.csv`` — one row per (scheme, district, year) with risk_score, band,
  reason. This is the headline artefact.
- ``features.csv`` — the full engineered feature matrix. Lets researchers
  reproduce scoring independently.
- ``model-card-<version>.md`` — a copy of the model card at export time.
- ``methodology.md`` — short plain-language description.
- ``LICENSE.txt`` — CC-BY-4.0 text.
- ``README.md`` — contents + citation info.

Usage::

    python -m ml.export_dataset --out dist/leakwatch-2026.zip

The export does not call the DB; it re-runs scoring in-process so the bundle
is self-contained and reproducible from the repo checkout alone.
"""

from __future__ import annotations

import argparse
import json
import logging
import shutil
import zipfile
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd

from ml.config import (
    FEATURE_COLUMNS,
    ID_COLS,
    MODEL_VERSION,
    PROCESSED_DIR,
    PROJECT_ROOT,
    SCHEME_LIST,
)
from ml.features import create_features
from ml.ingest import load_raw
from ml.join_external import join_external
from ml.preprocess import preprocess
from ml.score import score_frame
from ml.registry import load_latest

logger = logging.getLogger("ml.export_dataset")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")

LICENSE_TEXT = """Creative Commons Attribution 4.0 International (CC-BY-4.0)

You are free to:
  Share   — copy and redistribute the material in any medium or format
  Adapt   — remix, transform, and build upon the material for any purpose,
            even commercially.

Under the following terms:
  Attribution — You must give appropriate credit, provide a link to the
  license, and indicate if changes were made.

Full text: https://creativecommons.org/licenses/by/4.0/legalcode
"""


def _scheme_slice(scheme: str) -> tuple[pd.DataFrame, pd.DataFrame]:
    raw = load_raw(scheme)
    clean = preprocess(raw)
    enriched = join_external(clean)
    features = create_features(enriched)

    artifact = load_latest(scheme)
    scores = score_frame(artifact, features)

    features_out = features[ID_COLS + FEATURE_COLUMNS].copy()
    return scores, features_out


def _write_readme(path: Path, manifest: dict) -> None:
    path.write_text(
        "# LeakWatch — annual open data drop\n\n"
        f"**Generated:** {manifest['generated_at']}\n"
        f"**Model version:** {manifest['model_version']}\n"
        f"**Schemes included:** {', '.join(manifest['schemes'])}\n\n"
        "## Files\n\n"
        "- `scores.csv` — district-year risk scores (0–100) and band.\n"
        "- `features.csv` — engineered features used by the model.\n"
        "- `model-card-*.md` — model card at time of export.\n"
        "- `methodology.md` — plain-language description.\n"
        "- `LICENSE.txt` — CC-BY-4.0.\n\n"
        "## Citation\n\n"
        "> LeakWatch (" f"{manifest['year']}" "). Risk scores for Indian welfare-scheme "
        "fund disbursement. doi:TBD\n\n"
        "## Important caveats\n\n"
        "Scores are statistical anomaly indicators, **not accusations of fraud**. "
        "See `model-card-*.md` for known limitations.\n"
    )


def export(out_path: Path, schemes: list[str] | None = None) -> Path:
    schemes = schemes or SCHEME_LIST
    now = datetime.now(timezone.utc)
    logger.info("Exporting dataset for schemes=%s", schemes)

    staging = PROCESSED_DIR / f"_export_{now.strftime('%Y%m%dT%H%M%S')}"
    staging.mkdir(parents=True, exist_ok=True)

    score_frames: list[pd.DataFrame] = []
    feature_frames: list[pd.DataFrame] = []
    for scheme in schemes:
        scores, features = _scheme_slice(scheme)
        score_frames.append(scores)
        feature_frames.append(features)

    pd.concat(score_frames, ignore_index=True).to_csv(staging / "scores.csv", index=False)
    pd.concat(feature_frames, ignore_index=True).to_csv(staging / "features.csv", index=False)

    model_card_src = PROJECT_ROOT / "docs" / "model-card.md"
    if model_card_src.exists():
        shutil.copy(model_card_src, staging / f"model-card-{MODEL_VERSION}.md")

    (staging / "methodology.md").write_text(
        "# Methodology (summary)\n\n"
        "Ensemble anomaly detection over district-year records. Isolation Forest "
        "+ Local Outlier Factor, min-max normalised against training extrema, "
        "blended with fixed weights. Features are engineered in `ml/features.py`. "
        "See the full model card for limitations and the project repository for "
        "source code.\n"
    )
    (staging / "LICENSE.txt").write_text(LICENSE_TEXT)

    manifest = {
        "generated_at": now.isoformat(),
        "model_version": MODEL_VERSION,
        "schemes": schemes,
        "year": now.year,
        "rows": {
            "scores": int(sum(len(f) for f in score_frames)),
            "features": int(sum(len(f) for f in feature_frames)),
        },
    }
    (staging / "manifest.json").write_text(json.dumps(manifest, indent=2))
    _write_readme(staging / "README.md", manifest)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out_path, "w", zipfile.ZIP_DEFLATED) as zf:
        for p in sorted(staging.rglob("*")):
            if p.is_file():
                zf.write(p, arcname=p.name)

    shutil.rmtree(staging)
    logger.info("Wrote %s (%.1f KB)", out_path, out_path.stat().st_size / 1024)
    return out_path


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--out",
        default=str(PROJECT_ROOT / "dist" / f"leakwatch-{datetime.now().year}.zip"),
    )
    parser.add_argument(
        "--scheme",
        action="append",
        help="Restrict to given scheme(s). Repeat for multiple. Default: all in SCHEME_LIST.",
    )
    args = parser.parse_args()
    export(Path(args.out), schemes=args.scheme)


if __name__ == "__main__":
    main()
