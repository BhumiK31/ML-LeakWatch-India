# Phase 1 — ML Pipeline

**Duration:** 4 days (Days 2–5)
**Goal:** A reproducible pipeline that ingests raw scheme data, engineers features, trains an anomaly detector, produces a 0–100 Leak Risk Score per district-year, and explains every prediction.

## Design principles

- **Leakage-safe splits:** train on past years only, score future years. Never shuffle across time.
- **Unsupervised first:** no labeled corruption data exists. Treat it as anomaly detection.
- **Explainable by default:** every score ships with SHAP values + plain-English reason.
- **One artifact per run:** `models/leakwatch-v{semver}.pkl` containing model + preprocessor + feature metadata.

## File layout

```
ml/
├── config.py               paths, constants, feature list
├── ingest.py               read raw CSVs, validate schema
├── preprocess.py           clean, dedupe, canonical IDs, train/test split
├── features.py             feature engineering (extends current 5)
├── join_external.py        merge census, rainfall, election data
├── train.py                fit Isolation Forest + LOF + Autoencoder
├── score.py                batch scoring → writes to DB/CSV
├── explain.py              SHAP + plain-English reason generator
├── eda.py                  exploratory notebooks-as-scripts
├── registry.py             save/load model artifacts
└── tests/
    ├── test_features.py
    ├── test_preprocess.py
    └── fixtures/tiny.csv
```

## 1.1 Data layer

### `ingest.py`
- Reads raw scheme CSVs with a **schema contract** (Pydantic or pandera):
  - `year: int`
  - `state: str`
  - `district: str`
  - `funds: float` (INR lakhs)
  - `households_worked: int`
  - `scheme: str`
- Rejects files that don't match the contract with a clear error

### `preprocess.py`
- Canonicalize state/district names (UPPER, strip, known-alias table in `data/external/name_aliases.csv`)
- Deduplicate on `(scheme, year, state, district)`
- Impute missing values with district-level median, fall back to state median
- Clip outliers above 99.9th percentile (tracked, not dropped)
- **Time-aware split:** last year = test, everything else = train

### `join_external.py`
Merges per-district context data:
| Source | Column added | Why |
|---|---|---|
| Census 2011 | `population`, `rural_pct`, `poverty_index` | Normalize funds per capita |
| IMD rainfall | `rainfall_mm` | MGNREGA demand is weather-driven |
| Election Commission | `is_election_year`, `months_to_election` | Classic leak signal |
| Neighbor graph | `neighbor_fund_mean`, `neighbor_deviation` | Geographic context |

External files cached in `data/external/`, refreshed quarterly.

## 1.2 Feature engineering

Extends the current 5 features in [ml/features.py](../ml/features.py):

**Existing:**
- `fund_per_household`
- `fund_growth_yoy`
- `household_growth_yoy`
- `district_fund_ratio`
- `fund_zscore`

**New:**
- `rolling_3yr_fund_mean`, `rolling_3yr_fund_std`
- `fund_per_capita` (needs census join)
- `neighbor_deviation` (z-score vs geographic neighbors)
- `fund_growth_ratio` (funds grew faster than households? a common leak signature)
- `election_year_flag`
- `rainfall_adjusted_demand` (expected households given rainfall)
- `sudden_jump` (|YoY change| > 2σ of district's own history)

Output: one row per `(scheme, year, state, district)` with all features.

## 1.3 Models

### Baseline (ship first)
- **Isolation Forest** — handles high-dim, non-parametric, fast
- **Local Outlier Factor** — catches local anomalies Iso Forest misses

### Advanced (ship second)
- **Autoencoder** — reconstruction error as anomaly score; catches complex non-linear patterns
- Keras/PyTorch, 3-layer encoder, `mse` loss

### Ensemble
Weighted vote → **Leak Risk Score 0–100**:
- 40% Isolation Forest
- 30% LOF
- 30% Autoencoder

Score bands:
- `0–30` Low
- `31–60` Moderate
- `61–80` High
- `81–100` Critical

### Experiment tracking
MLflow logs: params, metrics (precision@k on synthetic injected anomalies), feature importances, artifact path.

## 1.4 Explainability

### `explain.py`
- Computes SHAP values per flagged district using `shap.TreeExplainer` (Iso Forest) and `shap.KernelExplainer` (Autoencoder)
- Returns top-5 contributing features with direction

### Plain-English reason generator
Template-based, one line per flag:
> *"Funds grew 340% YoY while households worked fell 12%. Per-household spend is 4.2σ above the national mean. Neighboring districts show no similar increase."*

Logic: map SHAP feature contributions to human-readable phrases via a rules file `ml/reason_templates.yaml`.

## 1.5 Batch scoring

### `score.py`
```
python -m ml.score --scheme MGNREGA --year 2024 --out data/processed/scores.csv
```
- Loads latest model from `models/`
- Runs full feature pipeline on requested slice
- Writes rows: `(scheme, year, state, district, risk_score, shap_json, reason)`
- Also pushes to Postgres if `--db` flag set

### Retraining trigger
`python -m ml.train --scheme MGNREGA` refits and bumps semver. Phase 2's admin endpoint will call this.

## Deliverables

1. All six ML module files filled in (no more empty stubs)
2. Unit tests for `features.py` + `preprocess.py` (golden-fixture regression)
3. One trained model artifact `models/leakwatch-v0.1.0.pkl`
4. Batch-scored CSV for MGNREGA 2021–2024 in `data/processed/`
5. MLflow UI accessible at `localhost:5000` during dev
6. `ml/README.md` documenting how to train, score, and explain

## Task checklist

- [ ] Write `ml/config.py` with feature list + paths
- [ ] Write `ml/ingest.py` with schema validation
- [ ] Fill `ml/preprocess.py` (clean + canonical + time split)
- [ ] Extend `ml/features.py` with all new features
- [ ] Write `ml/join_external.py` (stub external data files for now)
- [ ] Write `ml/train.py` — Isolation Forest + LOF baseline
- [ ] Add Autoencoder to `train.py`
- [ ] Build ensemble scorer in `ml/score.py`
- [ ] Fill `ml/explain.py` with SHAP + reason generator
- [ ] Write `reason_templates.yaml`
- [ ] Write `ml/registry.py` for artifact save/load
- [ ] Add unit tests with tiny fixture CSV
- [ ] Add MLflow tracking
- [ ] Run end-to-end: ingest → preprocess → features → train → score → explain

## Acceptance criteria

- `pytest ml/tests/` passes
- `python -m ml.train --scheme MGNREGA` produces a versioned model file
- `python -m ml.score --scheme MGNREGA --year 2024` outputs a CSV with 700+ district rows, each with risk score + reason
- SHAP plot renders for any flagged district
- Re-running training with same seed produces identical scores (reproducibility)

## Dependencies

- Phase 0 complete (repo structure, requirements.txt)

## Out of scope

- Serving model via API (Phase 2)
- Frontend visualization (Phase 3)
- Production retraining automation (Phase 5)
