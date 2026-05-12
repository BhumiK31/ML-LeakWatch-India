# LeakWatch Model Card

Maintained per Phase 6.2. Update on every version bump. One entry per version,
newest first.

## v0.1.0 — MGNREGA (current)

**Released:** 2026-04-20
**Artifact:** `ml/artifacts/leakwatch-mgnrega-v0.1.0.pkl`

### Intended use

Statistical anomaly detection over district-year records of MGNREGA fund
disbursement and households-worked figures. Output is a 0–100 risk score plus
one of four bands (Low / Moderate / High / Critical). The score surfaces
districts whose spending pattern deviates from learned norms. **It is not an
accusation of fraud.** Ground truth (confirmed diversion, ghost beneficiaries,
etc.) is out of scope for this model.

### Training data

- **Source:** MGNREGA MIS public yearly dumps, joined with Census 2011
  population and optional rainfall / election-year flags.
- **`fin_year` convention:** Indian financial-year-ending. `fin_year=2024`
  means FY 2023-24 (1 April 2023 to 31 March 2024). Verified against
  Wikipedia's *Fiscal year* article (India section). The pipeline asserts
  no row's `fin_year` exceeds the current FY by more than one.
- **Sub-row semantics:** the raw MGNREGA exports ship cumulative running
  snapshots — each row is the running annual total through that date.
  `ml.preprocess.deduplicate` aggregates by `max` per (district, year) to
  recover the true annual total. Verified against the portal's R7.1.2
  Outlays & Outcomes report (≈1% match). The earlier sum-aggregation
  inflated totals by ~6× (monthly cadence) or ~270× (daily cadence).
- **Range used for v0.1.0 training:** FY 2021 → FY 2025 (5 years), with
  FY 2026 held out as test.
- **Rows used for training:** 170 (5 years × 34 Maharashtra districts).
  Multi-state pulls via `tools/scrape_mgnrega.py` can grow this to ~700
  districts/year (≈3,500 rows for 5 train years).
- **Geography:** Maharashtra-only in the shipped fixture (35 districts).
  The Playwright scraper at `tools/scrape_mgnrega.py` pulls all 34 states
  + UTs from the MGNREGA MIS portal; running it once and re-training gives
  national coverage (see `data/raw/README.md`).
- **Feature engineering:** see `ml/features.py`. The training pipeline
  drops constant features automatically; with no external data populated,
  `fund_per_capita`, `election_year_flag`, and `zero_workforce_flag` are
  excluded (the model uses 11 active columns instead of all 14). Once
  external CSVs from `docs/data-templates/` land in `data/external/`,
  these re-activate.

### Features

| Feature | Description |
|---|---|
| `fund_per_household` | Total disbursement ÷ households worked |
| `fund_growth_yoy` | YoY change in funds, as a ratio |
| `household_growth_yoy` | YoY change in households worked |
| `district_fund_ratio` | District funds ÷ state funds for the year |
| `fund_zscore` | Z-score of funds within the state-year |
| `rolling_3yr_fund_mean` | 3-year trailing mean of funds |
| `rolling_3yr_fund_std` | 3-year trailing std of funds |
| `fund_per_capita` | Funds ÷ district population |
| `neighbor_deviation` | Deviation from neighbouring-districts average |
| `fund_growth_ratio` | Fund growth ÷ household growth |
| `rainfall_adjusted_demand` | Funds adjusted for rainfall shortfall |
| `sudden_jump` | Flag when YoY fund change > 3σ |
| `election_year_flag` | 1 if district was in a state-election year |

### Model

Weighted ensemble:

- Isolation Forest (sklearn, 200 trees, contamination 0.05) — weight 0.4
- Local Outlier Factor (k=20, novelty=True) — weight 0.3
- Autoencoder slot — weight 0.3 *(not shipped in v0.1; weight is redistributed
  across the first two at scoring time — see `ml/score.py`)*

Raw scores are min-max normalised against training-time extrema
(`iforest_min/max`, `lof_min/max` in `train_stats`) before blending.

### Known limitations

- **Small training set** (~170 rows). Anomalies at the tails of the learned
  distribution may be unstable across retrains.
- **No counterfactual for natural disasters.** A genuine flood-relief surge
  can look identical to a leak. Always cross-check `rainfall_adjusted_demand`
  and contextual news before acting on a flagged district.
- **No counterfactual for legitimate policy changes.** A newly-launched state
  scheme doubling MGNREGA disbursements will appear anomalous.
- **Name-matching is imperfect.** District name aliases are handled via
  `data/external/name_aliases.csv` but new districts (carve-outs from existing
  ones) may join poorly.
- **Autoencoder slot unshipped.** The ensemble is effectively 2-of-3; expect
  v0.2.x to close this gap.
- **Single scheme.** Cross-scheme signals (same contractor across schemes)
  are not available until Phase 6.1 ingests a second scheme.

### Fairness audit

*Not yet performed for v0.1.0.* Planned for v0.2: check whether the
distribution of flagged districts over-indexes on any region, state, or
population-size bucket relative to the base rate. Publish findings alongside
the next retrain.

### Evaluation

No labelled ground truth exists at release. Precision@100 — how many of the
top-100 flagged districts later turn out to be genuinely anomalous — will be
tracked from launch via the `outcome_labels` table and published at
`/api/methodology/metrics`. See `docs/phase-6-post-launch.md` §6.2.

### Governance

- Retrains: quarterly, first week of each fiscal quarter (see
  `docs/runbook-retrain.md`).
- Drift monitoring: `python -m ml.drift --scheme MGNREGA` — alerts when any
  feature's distribution shifts > 1.0 KL from training baseline.
- Changelog: `docs/CHANGELOG.md` — every version bump posts a summary of
  which districts changed bands.

### Contact

File an issue at the project repo for corrections, data concerns, or
right-of-reply submissions. District administrators can post context via
`POST /api/annotations` (moderated before publication).
