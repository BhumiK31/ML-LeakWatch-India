# Raw scheme data (`data/raw/`)

The `data/raw/` directory is **gitignored** (see `.gitignore`); raw scheme
exports live there but are not committed. The shipped fixture
[`tests/fixtures/mgnrega.csv`](../../tests/fixtures/mgnrega.csv) is the
working bootstrap dataset (Maharashtra, FY 2021–2024). Copy this README to
`data/raw/README.md` after a fresh clone if you want it discoverable from
that directory.

## Quickstart with the shipped fixture

```bash
mkdir -p data/raw
cp tests/fixtures/mgnrega.csv data/raw/mgnrega.csv
python -m ml.train --scheme MGNREGA
python -m ml.score --scheme MGNREGA --year 2024
```

The pipeline expects the CSV at `data/raw/mgnrega.csv` (configurable via
`ml.config.MGNREGA_RAW`). After scoring, results land in
`data/processed/scores-mgnrega-2024.csv`.

## Schema

Required columns (canonical names map in `ml/config.py::CANONICAL_COLUMNS`):

| Source column | Pipeline column | Type |
|---|---|---|
| `fin_year` | `year` | int (FY-ending convention; see below) |
| `state_name` | `state` | str (UPPERCASE on ingest) |
| `district_name` | `district` | str (UPPERCASE on ingest) |
| `Total_Exp` | `funds` | float (lakhs ₹) |
| `Total_Households_Worked` | `households_worked` | int |

Whitespace-padded headers and values are tolerated by `ml.ingest.base`
(stripped at read time). One row per (district, sub-period) is fine — the
pipeline aggregates monthly sub-rows to annual via `deduplicate(sum)`.

## `fin_year` convention

`fin_year=N` represents **Indian Financial Year (N-1)–N** — i.e., 1 April
of year (N-1) through 31 March of year N. Examples:

| Value | Period |
|---|---|
| `2024` | 1 Apr 2023 → 31 Mar 2024 (FY 2023-24) |
| `2025` | 1 Apr 2024 → 31 Mar 2025 (FY 2024-25) |
| `2026` | 1 Apr 2025 → 31 Mar 2026 (FY 2025-26) |

`ml.ingest.base.validate_rows` raises if a row's `fin_year` exceeds the
current calendar year + 1 under this convention.

## Adding more states

The shipped fixture covers only Maharashtra. To get a national model:

1. Visit [nrega.dord.gov.in](https://nrega.dord.gov.in/) (the live MGNREGA
   MIS — used to redirect from `nrega.nic.in`).
2. Navigate to *Reports → Expenditure → State-wise* (or the equivalent
   path; the portal layout drifts seasonally).
3. For each state, export the per-district yearly summary in the same
   schema as the columns above.
4. Concatenate all state CSVs into a single `data/raw/mgnrega.csv` (or any
   filename — point `MGNREGA_RAW` in `ml/config.py` to it).
5. Re-train: `python -m ml.train --scheme MGNREGA`.

The pipeline is state-agnostic. The `neighbor_deviation` feature
(currently a single-state z-score, equivalent to `fund_zscore` when only
one state is present) becomes meaningful once multiple states ship.

## Adding a second scheme (PM-KISAN, etc.)

Stub at `ml/ingest/pm_kisan.py`. Drop a CSV with the same canonical columns
at `data/raw/pm_kisan.csv` (declared in `ml/ingest/registry.py`), then:

```bash
python -m ml.train --scheme PM-KISAN
```

For PM-KISAN, `households_worked` stands in for beneficiary-household count
and `funds` for total disbursement. Feature engineering treats them
identically.

## Sub-row semantics

Each row in the raw export is a **cumulative running total** from the start
of the FY through that snapshot's date — *not* a delta and *not* a
sub-district slice. `ml.preprocess.deduplicate` aggregates by `max` per
(district, year) to recover the year-end annual total. Empirically verified
against the portal's R7.1.2 Outlays & Outcomes report — match to ~1%.

The cadence varies by year (monthly for FY 2021-2024 = 12 snapshots/district,
daily for FY 2025-2026 = ~270 snapshots/district), but the cumulative
semantics are the same. The `max` aggregation is correct for both.

## Pulling more states with `tools/scrape_mgnrega.py`

The repo ships a Playwright scraper that hits the public MGNREGA MIS portal
and pulls the same `(state, district, fin_year, Total_Exp, Total_Households_Worked)`
schema. It handles the math captcha (the answer is leaked in a hidden
`hfCaptcha` field — security theater) and the URL signing flow.

```bash
# Pull all states for FY 2024 only (~3 minutes):
python -m tools.scrape_mgnrega --years 2024 --states ALL --out data/raw/mgnrega.csv --restart

# All states, all six years (~15-20 minutes; appends, resumable):
python -m tools.scrape_mgnrega --years 2021 2022 2023 2024 2025 2026 --states ALL --out data/raw/mgnrega.csv --restart

# Specific states only:
python -m tools.scrape_mgnrega --years 2024 --states GUJARAT KARNATAKA --out /tmp/sample.csv --restart
```

The scraper's output is already in district-year aggregate form (one row per
district-year, no sub-rows), so it's smaller than the fixture (~1700 rows for
all 34 states × 1 year vs 18k for MH × 6 years monthly). Both shapes work
with the pipeline.
