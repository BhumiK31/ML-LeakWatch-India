from __future__ import annotations

import logging
from pathlib import Path

import pandas as pd

from ml.config import ID_COLS, NAME_ALIASES

logger = logging.getLogger("ml.preprocess")

def _load_aliases() -> dict[str, str]:
    if not Path(NAME_ALIASES).exists():
        return {}
    aliases = pd.read_csv(NAME_ALIASES)
    return dict(
        zip(
            aliases["alias"].str.upper().str.strip(),
            aliases["canonical"].str.upper().str.strip(),
        )
    )


def canonicalize(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    for col in ["state", "district", "scheme"]:
        df[col] = df[col].astype(str).str.upper().str.strip()

    aliases = _load_aliases()
    if aliases:
        df["district"] = df["district"].replace(aliases)
        df["state"] = df["state"].replace(aliases)
    return df


def deduplicate(df: pd.DataFrame) -> pd.DataFrame:
    """Collapse to one row per (scheme, year, state, district).

    The MGNREGA MIS export ships per-district rows as **cumulative monthly /
    daily snapshots**: each row reports the running total from the start of
    the financial year through that snapshot's date. Verified empirically by
    comparing the fixture's max-of-snapshots against the portal's R7.1.2
    *Outlays & Outcomes* report — the EOY snapshot (or the max across all
    snapshots) matches the official annual total to within ~1%.

    So we aggregate by ``max`` per (scheme, year, state, district): pick the
    largest snapshot, which is the year-end cumulative. Summing — the previous
    behaviour — over-counted by the number of sub-rows (e.g. 12× for monthly
    cadence, ~270× for daily cadence in FY 2025-26).
    """
    numeric = [c for c in ("funds", "households_worked") if c in df.columns]
    agg = {col: "max" for col in numeric}
    return df.groupby(ID_COLS, as_index=False, sort=False).agg(agg)


def impute_missing(df: pd.DataFrame, cols: list[str] | None = None) -> pd.DataFrame:
    df = df.copy()
    cols = cols or ["funds", "households_worked"]
    for col in cols:
        district_median = df.groupby(["scheme", "state", "district"])[col].transform("median")
        state_median = df.groupby(["scheme", "state"])[col].transform("median")
        df[col] = df[col].fillna(district_median).fillna(state_median).fillna(df[col].median())
    return df


def clip_outliers(
    df: pd.DataFrame, cols: list[str] | None = None, quantile: float = 0.999
) -> pd.DataFrame:
    df = df.copy()
    cols = cols or ["funds", "households_worked"]
    df["clipped_flag"] = False
    for col in cols:
        cap = df[col].quantile(quantile)
        mask = df[col] > cap
        df.loc[mask, "clipped_flag"] = True
        df[col] = df[col].astype(float)
        df.loc[mask, col] = cap
    return df


def time_split(
    df: pd.DataFrame, test_year: int | None = None
) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Split by year: last year = test, everything else = train."""
    if test_year is None:
        test_year = int(df["year"].max())
    train = df[df["year"] < test_year].copy()
    test = df[df["year"] >= test_year].copy()
    return train, test


def preprocess(df: pd.DataFrame) -> pd.DataFrame:
    df = canonicalize(df)
    df = deduplicate(df)
    df = impute_missing(df)
    df = clip_outliers(df)
    return df.sort_values(ID_COLS).reset_index(drop=True)
