# ml/ — LeakWatch ML pipeline

Ingest raw scheme data → preprocess → feature-engineer → train ensemble
anomaly detector → score districts → explain every flag.

## Modules

| File | Role |
|---|---|
| `config.py` | Paths, feature list, ensemble weights, score bands, seed |
| `ingest.py` | Read raw CSV, canonical column rename, pydantic schema check |
| `preprocess.py` | Canonicalize names, sum sub-district rollups, impute, clip, time-split |
| `join_external.py` | Merge census / rainfall / elections if files exist |
| `features.py` | 12 numeric + 1 boolean feature |
| `train.py` | Isolation Forest + LOF, scaler, train stats → versioned pkl |
| `score.py` | Load artifact, score rows, 0–100 Leak Risk + band + reason |
| `predict.py` | Thin wrapper for Phase 2 API — single-row / batch prediction |
| `explain.py` | SHAP TreeExplainer on IF + template-based reason generator |
| `registry.py` | Versioned save/load of `ModelArtifact` |
| `reason_templates.yaml` | Feature → human-readable phrase map |

## Quickstart

```bash
source venv/bin/activate
pip install -r requirements-dev.txt

# 0. One-time: copy data/raw/mgnrega.csv etc. from csv-reference/ snapshot.
#    data/raw/ is gitignored, so without this step train fails with
#    FileNotFoundError: Raw scheme file not found.
python -m tools.hydrate_data

# 1. Train
python -m ml.train --scheme MGNREGA
# → ml/artifacts/leakwatch-mgnrega-v0.1.0.pkl

# 2. Batch score a year
python -m ml.score --scheme MGNREGA --year 2026
# → data/processed/scores-mgnrega-2026.csv

# 3. Score all years, skip SHAP for speed
python -m ml.score --scheme MGNREGA --no-explain

# 4. Tests
pytest
```

## Data grain

One row per `(scheme, year, state, district)`. Raw files with
block/taluka-level sub-rows are **summed**, not deduplicated, inside
`preprocess.deduplicate`.

## Models

- **Isolation Forest** (40% of ensemble) — tree-based, handles high-dim
- **Local Outlier Factor** (30%, `novelty=True`) — local density
- **Autoencoder** (30%) — not yet shipped in v0.1; its weight is
  redistributed proportionally so the ensemble is still a valid weighted
  average. Add in a future iteration.

Scores are min-max normalized using training-set ranges (stored on the
artifact) so the 0–100 Leak Risk is stable across runs.

### Bands

| Range | Label |
|---|---|
| 0–30 | Low |
| 31–60 | Moderate |
| 61–80 | High |
| 81–100 | Critical |

## Reproducibility

`RANDOM_SEED=42` is baked into `config.py` and propagated to Isolation
Forest. Re-running `train` + `score` produces byte-identical output
CSVs — verified in CI via the pytest suite.

## External data

`data/external/` may contain:

- `name_aliases.csv` (`alias,canonical`) for district/state renaming
- `census.csv` (`state,district,population,rural_pct,poverty_index`)
- `rainfall.csv` (`state,district,year,rainfall_mm`)
- `elections.csv` (`state,year,is_election_year,months_to_election`)

All optional — missing files are tolerated, and feature engineering falls
back to safe defaults (zero-filled per-capita, flat rainfall demand, etc.).

## SHAP + reasons

For every row at risk ≥ 31, `explain.py` runs `shap.TreeExplainer` on the
Isolation Forest and picks the top 3 contributing features. Each is
rendered through `reason_templates.yaml` into one plain-English sentence.
If SHAP isn't installed, a rank-by-absolute-value fallback kicks in so the
pipeline still produces readable reasons.

## Not in Phase 1

- Autoencoder (deferred)
- MLflow tracking (deferred — the artifact + `.json` sidecar already record
  what MLflow's free-tier would log)
- Serving via FastAPI → Phase 2
- Production retraining automation → Phase 5
