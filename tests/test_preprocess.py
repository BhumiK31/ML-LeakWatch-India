from pathlib import Path

import pandas as pd

from ml.ingest import read_scheme_csv
from ml.preprocess import canonicalize, clip_outliers, deduplicate, preprocess, time_split

FIXTURE = Path(__file__).parent / "fixtures" / "tiny.csv"


def _fixture_df() -> pd.DataFrame:
    return read_scheme_csv(FIXTURE, scheme="MGNREGA")


def test_canonicalize_uppercases_and_strips():
    df = _fixture_df()
    out = canonicalize(df)
    assert set(out["state"].unique()) == {"MAHARASHTRA"}
    assert "BETA" in set(out["district"].unique())
    assert not any(d.startswith(" ") or d.endswith(" ") for d in out["district"].unique())


def test_deduplicate_picks_max_sub_row():
    df = canonicalize(_fixture_df())
    # Alpha 2021 has two raw cumulative snapshots (funds 100, 50; hh 1000, 400).
    # MAX picks the year-end snapshot (the larger one).
    out = deduplicate(df)
    alpha_2021 = out[(out["district"] == "ALPHA") & (out["year"] == 2021)].iloc[0]
    assert alpha_2021["funds"] == 100.0
    assert alpha_2021["households_worked"] == 1000


def test_deduplicate_one_row_per_id():
    df = canonicalize(_fixture_df())
    out = deduplicate(df)
    assert len(out) == len(out.drop_duplicates(subset=["scheme", "year", "state", "district"]))


def test_clip_outliers_flags_and_caps():
    df = canonicalize(_fixture_df())
    df = deduplicate(df)
    # Alpha 2024 funds = 500 is the high outlier.
    out = clip_outliers(df, quantile=0.5)
    assert out["clipped_flag"].any()
    assert out["funds"].max() <= df["funds"].quantile(0.5)


def test_time_split_uses_last_year_as_test():
    df = preprocess(_fixture_df())
    train, test = time_split(df)
    assert train["year"].max() < test["year"].min()
    assert test["year"].min() == df["year"].max()


def test_time_split_respects_explicit_year():
    df = preprocess(_fixture_df())
    train, test = time_split(df, test_year=2023)
    assert set(train["year"].unique()).issubset({2021, 2022})
    assert set(test["year"].unique()).issubset({2023, 2024})
