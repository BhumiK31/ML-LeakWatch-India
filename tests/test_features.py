from pathlib import Path

import numpy as np

from ml.config import FEATURE_COLUMNS
from ml.features import create_features
from ml.ingest import read_scheme_csv
from ml.preprocess import preprocess

FIXTURE = Path(__file__).parent / "fixtures" / "tiny.csv"


def _prepared():
    df = read_scheme_csv(FIXTURE, scheme="MGNREGA")
    return create_features(preprocess(df))


def test_all_expected_feature_columns_present():
    df = _prepared()
    for col in FEATURE_COLUMNS:
        assert col in df.columns, f"missing feature column: {col}"


def test_fund_per_household_matches_formula():
    df = _prepared()
    expected = df["funds"] / (df["households_worked"] + 1)
    np.testing.assert_allclose(df["fund_per_household"], expected)


def test_no_nan_or_inf_in_features():
    df = _prepared()
    arr = df[FEATURE_COLUMNS].to_numpy(dtype=float)
    assert not np.isnan(arr).any(), "NaN leaked into feature matrix"
    assert not np.isinf(arr).any(), "inf leaked into feature matrix"


def test_growth_columns_are_zero_for_first_year_of_each_district():
    df = _prepared().sort_values(["scheme", "state", "district", "year"])
    first_rows = df.groupby(["scheme", "state", "district"]).head(1)
    assert (first_rows["fund_growth_yoy"] == 0).all()
    assert (first_rows["household_growth_yoy"] == 0).all()


def test_fund_growth_ratio_finite_even_when_household_growth_is_zero():
    df = _prepared()
    assert np.isfinite(df["fund_growth_ratio"]).all()
