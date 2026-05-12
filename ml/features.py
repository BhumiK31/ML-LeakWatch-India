from __future__ import annotations

import numpy as np
import pandas as pd

from ml.config import ID_COLS

EPS = 1e-6


def _district_group(df: pd.DataFrame):
    return df.groupby(["scheme", "state", "district"], sort=False)


def add_base_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df = df.sort_values(ID_COLS).reset_index(drop=True)

    # Treat zero households as "no workforce" — dividing real funds into a
    # 1-household placeholder fabricates 100×–1000× anomalies. Keep the raw
    # zero as a separate flag, compute the ratio against NaN, then impute
    # within state-year (then state, then global) median.
    df["zero_workforce_flag"] = (df["households_worked"] == 0).astype(int)
    hh = df["households_worked"].where(df["households_worked"] > 0)
    fph = df["funds"] / (hh + 1)
    fph = fph.fillna(
        df.assign(_fph=fph).groupby(["scheme", "state", "year"])["_fph"].transform("median")
    )
    fph = fph.fillna(
        df.assign(_fph=fph).groupby(["scheme", "state"])["_fph"].transform("median")
    )
    fph = fph.fillna(fph.median())
    df["fund_per_household"] = fph

    g = _district_group(df)
    # pct_change from a zero baseline (e.g., a newly-carved-out district that
    # had no MGNREGA disbursement in year N-1) returns +/- inf; treat those
    # as "no prior data" with the same 0 fallback used for missing prior years.
    df["fund_growth_yoy"] = (
        g["funds"].pct_change().replace([np.inf, -np.inf], 0).fillna(0)
    )
    df["household_growth_yoy"] = (
        g["households_worked"].pct_change().replace([np.inf, -np.inf], 0).fillna(0)
    )

    year_mean = df.groupby(["scheme", "year"])["funds"].transform("mean")
    df["district_fund_ratio"] = df["funds"] / (year_mean + 1)

    df["fund_zscore"] = df.groupby(["scheme", "year"])["funds"].transform(
        lambda x: (x - x.mean()) / (x.std() + EPS)
    )
    return df


def add_rolling_features(df: pd.DataFrame, window: int = 3) -> pd.DataFrame:
    df = df.copy()
    g = _district_group(df)
    df["rolling_3yr_fund_mean"] = g["funds"].transform(
        lambda x: x.rolling(window, min_periods=1).mean()
    )
    df["rolling_3yr_fund_std"] = (
        g["funds"].transform(lambda x: x.rolling(window, min_periods=1).std()).fillna(0)
    )
    return df


GROWTH_RATIO_DENOM_FLOOR = 0.05


def add_growth_ratio(df: pd.DataFrame) -> pd.DataFrame:
    """Ratio of fund growth to household growth, with a denominator floor.

    Without a floor, a flat-household / growing-fund row produces a
    near-infinite ratio (EPS=1e-6 → ratio ~5e5) that swamps the StandardScaler.
    A 5% floor caps the ratio's magnitude at 20× fund_growth, which keeps the
    "funds grow faster than work" signal visible without dominating the model.
    """
    df = df.copy()
    denom = df["household_growth_yoy"].abs().clip(lower=GROWTH_RATIO_DENOM_FLOOR)
    df["fund_growth_ratio"] = df["fund_growth_yoy"] / denom
    df["fund_growth_ratio"] = df["fund_growth_ratio"].replace([np.inf, -np.inf], 0).fillna(0)
    return df


def add_sudden_jump(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    g = _district_group(df)
    hist_std = g["fund_growth_yoy"].transform(lambda x: x.expanding().std()).fillna(0)
    df["sudden_jump"] = (df["fund_growth_yoy"].abs() > (2 * hist_std + EPS)).astype(int)
    return df


def add_per_capita(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    if "population" in df.columns:
        df["fund_per_capita"] = df["funds"] / (df["population"] + 1)
    else:
        df["fund_per_capita"] = 0.0
    return df


def add_neighbor_deviation(df: pd.DataFrame) -> pd.DataFrame:
    """State-level proxy until a true geographic-neighbor graph lands in Phase 2."""
    df = df.copy()
    state_stats = (
        df.groupby(["scheme", "state", "year"])["funds"].agg(["mean", "std"]).reset_index()
    )
    state_stats.columns = ["scheme", "state", "year", "_state_mean", "_state_std"]
    df = df.merge(state_stats, on=["scheme", "state", "year"], how="left")
    df["neighbor_deviation"] = (df["funds"] - df["_state_mean"]) / (df["_state_std"] + EPS)
    df["neighbor_fund_mean"] = df["_state_mean"]
    df = df.drop(columns=["_state_mean", "_state_std"])
    return df


def add_election_flag(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    if "is_election_year" in df.columns:
        df["election_year_flag"] = df["is_election_year"].astype(int)
    else:
        df["election_year_flag"] = 0
    return df


def add_rainfall_adjusted_demand(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    if "rainfall_mm" in df.columns:
        state_rain = df.groupby(["scheme", "state", "year"])["rainfall_mm"].transform("mean")
        rain_deficit = (state_rain - df["rainfall_mm"]) / (state_rain + EPS)
        df["rainfall_adjusted_demand"] = df["households_worked"] * (1 + rain_deficit.clip(-1, 1))
    else:
        df["rainfall_adjusted_demand"] = df["households_worked"].astype(float)
    return df


def create_features(df: pd.DataFrame) -> pd.DataFrame:
    df = add_base_features(df)
    df = add_rolling_features(df)
    df = add_growth_ratio(df)
    df = add_sudden_jump(df)
    df = add_per_capita(df)
    df = add_neighbor_deviation(df)
    df = add_election_flag(df)
    df = add_rainfall_adjusted_demand(df)
    return df
