"""End-to-end smoke against the real-world MGNREGA fixture.

The synthetic ``tiny.csv`` fixture has clean headers and no edge-case rows, so
it can't catch problems that only appear in production data:

- Whitespace-padded CSV headers/values (silently breaks column rename).
- Mixed reporting grain across years (silent over-counting on sum).
- Zero-household rows that warp ``fund_per_household``.
- Constant or NaN-prone feature columns that StandardScaler degrades to 0.

These tests load the real 18k-row Maharashtra fixture and assert the pipeline
remains usable end-to-end.
"""

from __future__ import annotations

from pathlib import Path

import numpy as np

from ml.config import FEATURE_COLUMNS
from ml.features import create_features
from ml.ingest import read_scheme_csv
from ml.preprocess import preprocess, time_split

FIXTURE = Path(__file__).parent / "fixtures" / "mgnrega.csv"

# All six years use cumulative-snapshot rows. With ``deduplicate(max)`` they
# all aggregate correctly to the official annual total; verified against the
# portal's R7.1.2 Outlays & Outcomes report (~1% match).
EXPECTED_YEARS = {2021, 2022, 2023, 2024, 2025, 2026}


def _prepared():
    raw = read_scheme_csv(FIXTURE, scheme="MGNREGA")
    return create_features(preprocess(raw))


def test_ingest_handles_whitespace_headers_and_values(tmp_path):
    """Regression: the production export pretty-prints headers and values.
    The fixture is now stored clean, so we synthesize a dirty copy in-test
    to keep the trim logic covered.
    """
    dirty = tmp_path / "dirty.csv"
    dirty.write_text(
        "fin_year, state_name , district_name            , Total_Exp           , Total_Households_Worked\n"
        "    2021, MAHARASHTRA, ALPHA                    ,  100.0               ,                   1000\n"
        "    2022, MAHARASHTRA, BETA                     ,  200.0               ,                   2000\n"
    )
    raw = read_scheme_csv(dirty, scheme="MGNREGA")
    assert set(raw.columns) == {"scheme", "year", "state", "district", "funds", "households_worked"}
    assert (raw["state"] == raw["state"].str.strip()).all()
    assert (raw["district"] == raw["district"].str.strip()).all()


def test_all_years_survive_preprocess():
    raw = read_scheme_csv(FIXTURE, scheme="MGNREGA")
    clean = preprocess(raw)
    years = set(clean["year"].unique().tolist())
    assert EXPECTED_YEARS.issubset(years), (
        f"preprocess dropped years that should have been kept; missing={EXPECTED_YEARS - years}"
    )


def test_yoy_growth_is_plausible():
    """Real MGNREGA YoY growth in summed-across-districts funds typically sits
    in the ±100% range (drought years can spike). If we accidentally re-sum
    cumulative snapshots, the YoY would jump 5×–30× — fail well below that.
    """
    raw = read_scheme_csv(FIXTURE, scheme="MGNREGA")
    clean = preprocess(raw)
    yearly = clean.groupby("year")["funds"].sum()
    yoy = yearly.pct_change().dropna()
    assert (yoy.abs() < 3.0).all(), (
        f"Implausible YoY growth — likely indicates the cumulative-snapshot "
        f"rows are being summed instead of max'd: {yoy.to_dict()}"
    )


def test_deduplicate_collapses_to_one_row_per_district_year():
    raw = read_scheme_csv(FIXTURE, scheme="MGNREGA")
    clean = preprocess(raw)
    dups = clean.duplicated(subset=["scheme", "year", "state", "district"])
    assert not dups.any(), f"{dups.sum()} duplicate (scheme,year,state,district) rows"


def test_all_feature_columns_present_and_finite():
    df = _prepared()
    for col in FEATURE_COLUMNS:
        assert col in df.columns, f"missing feature column: {col}"
        values = df[col].to_numpy(dtype=float)
        assert np.isfinite(values).all(), f"non-finite values in {col}"


def test_core_features_carry_signal():
    """Constants slip through when external data is missing or fired flags
    never trigger; explicitly check the *core* features that drive the model."""
    df = _prepared()
    must_vary = [
        "fund_per_household",
        "fund_growth_yoy",
        "household_growth_yoy",
        "district_fund_ratio",
        "fund_zscore",
        "rolling_3yr_fund_mean",
        "neighbor_deviation",
        "fund_growth_ratio",
    ]
    for col in must_vary:
        assert df[col].std() > 0, f"core feature {col} is constant — won't contribute to model"


def test_time_split_train_has_enough_rows():
    df = _prepared()
    train, test = time_split(df)
    assert len(train) >= 100, (
        f"time_split train has only {len(train)} rows; "
        "IsolationForest with 14 features needs more"
    )
    assert len(test) > 0


def test_zero_workforce_does_not_explode_fund_per_household():
    df = _prepared()
    fph = df["fund_per_household"]
    # Without the imputation fix, zero-hh rows pushed the max to ~350× the
    # median. After the fix the imputed values should stay within an order of
    # magnitude of the population spread.
    assert fph.max() < 100 * fph.median(), (
        f"fund_per_household has runaway max={fph.max():.2f} vs median={fph.median():.4f}"
    )


def test_fund_growth_ratio_stays_bounded():
    df = _prepared()
    # With the 0.05 denominator floor, |ratio| <= |fund_growth_yoy| / 0.05.
    # Allow a small slack for rounding; runaway 1e5+ values would fail this.
    assert df["fund_growth_ratio"].abs().max() < 1e4
