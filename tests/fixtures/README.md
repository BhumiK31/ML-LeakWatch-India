# Test fixtures — data quality notes

## `mgnrega.csv` (1.7 MB, 18,433 rows)

The fixture is a real Maharashtra MGNREGA export, used by both the test suite
and (when copied to `data/raw/mgnrega.csv`) the training pipeline. It exists
to exercise the full `ingest → preprocess → features → train → score` path
with production-shaped data.

### Schema

| Column | Type | Renamed to |
|---|---|---|
| `fin_year` | int | `year` |
| `state_name` | str | `state` |
| `district_name` | str | `district` |
| `Total_Exp` | float (lakhs ₹) | `funds` |
| `Total_Households_Worked` | int | `households_worked` |

### Coverage

- **State**: Maharashtra only (35 districts).
- **Years present**: FY 2021 – FY 2026 (all six years are usable; see "Sub-row
  semantics" below).
- **Sub-row grain**: 12 rows per district per year for FY 2021–2024 (monthly
  cadence) and ~270 rows for FY 2025-2026 (daily cadence). Both shapes are
  **cumulative** — see below.

### Sub-row semantics — IMPORTANT

The MGNREGA MIS exports each row as a **cumulative running total** from the
start of the financial year through that snapshot's date, not a delta or a
sub-unit slice. This was confirmed empirically by cross-checking against the
portal's [R7.1.2 Outlays & Outcomes](https://mnregaweb4.dord.gov.in/netnrega/state_html/outlayvscomest.aspx)
report — the `max` over snapshots matches the official annual total to ~1%.

For AHMEDNAGAR FY 2024 the 12 monthly snapshots are:
```
month  Total_Exp  Total_Households_Worked
1        373.68          9,742   ← only April reported
2        778.70         19,948
3      1,580.19         28,980
...
12    10,717.83         73,673   ← end of FY = the true annual total
```

Therefore `ml.preprocess.deduplicate` **takes the max**, not the sum.
Summing 12 cumulative snapshots (the previous behaviour) would multiply the
true annual figure by ~6×. With the FY 2025-26 daily grain the inflation
factor was ~270×.

### Known limitations

#### 1. `fin_year` semantics
Indian convention: `fin_year=2024` means **FY 2023-24** (1 April 2023 –
31 March 2024). Verified against
[Wikipedia: Fiscal year (India)](https://en.wikipedia.org/wiki/Fiscal_year#India)
and asserted by `ml.ingest.base.validate_rows`. The portal label is
`"YYYY-YYYY"` (e.g., `"2023-2024"`); the integer used internally is the
ending year.

#### 2. 152 zero-household sub-rows in FY 2026
All 152 zero-`Total_Households_Worked` raw rows are early-period snapshots
in FY 2025-26 (start of the FY, before any work was reported). After the
`max` aggregation in `deduplicate`, the year-end snapshot (~70k–200k
households per district) dominates and the zeros never reach the model.

#### 3. Single-state fixture limits "neighbor" comparisons
The shipped fixture is Maharashtra-only — `neighbor_deviation` collapses to
a per-year-of-Maharashtra z-score and duplicates `fund_zscore`. The
[`tools/scrape_mgnrega.py`](../../tools/scrape_mgnrega.py) Playwright
scraper can pull all 35 states in ~3 minutes per fiscal year; once those
results land at `data/raw/mgnrega.csv`, `neighbor_deviation` becomes a real
state-vs-state signal.

#### 4. No external enrichment
The pipeline expects optional `data/external/{census,rainfall,elections}.csv`.
None ship with the repo, so `fund_per_capita`, `rainfall_adjusted_demand`,
and `election_year_flag` are constants that the training pipeline drops
from the active feature list (see `train_stats['dropped_features']` in the
saved artifact). Templates live at [`docs/data-templates/`](../../docs/data-templates/).

### Cleanup history

- **Whitespace-stripped in place**. Headers and string values previously
  contained pretty-printing whitespace (`' state_name '`, `' MAHARASHTRA'`),
  which silently broke `df.rename(columns=...)`. Pipeline code in
  `ml/ingest/base.py` still defensively trims any future dirty input
  (verified by `tests/test_real_fixture.py::test_ingest_handles_whitespace_headers_and_values`).
- **Switched from sum to max aggregation** in `ml.preprocess.deduplicate`.
  Earlier sum-aggregation produced ~6×–270× inflated annual totals depending
  on sub-row cadence.

## `tiny.csv` (468 B, 12 rows)

Hand-rolled synthetic fixture for unit tests. Uses two cumulative snapshots
for `(2021, MAHARASHTRA, ALPHA)` so that
`test_deduplicate_picks_max_sub_row` can verify the max-over-snapshots
behaviour. Not representative of production data — use `mgnrega.csv` for
end-to-end checks.
