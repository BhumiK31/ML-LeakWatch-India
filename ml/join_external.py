from __future__ import annotations

from pathlib import Path

import pandas as pd

from ml.config import CENSUS_STUB, ELECTIONS_STUB, RAINFALL_STUB


def _read_if_exists(path: Path, required_cols: list[str]) -> pd.DataFrame | None:
    if not Path(path).exists():
        return None
    df = pd.read_csv(path)
    missing = set(required_cols) - set(df.columns)
    if missing:
        raise ValueError(f"External file {path} missing columns: {missing}")
    return df


def load_census() -> pd.DataFrame | None:
    return _read_if_exists(CENSUS_STUB, ["state", "district", "population", "rural_pct", "poverty_index"])


def load_rainfall() -> pd.DataFrame | None:
    return _read_if_exists(RAINFALL_STUB, ["state", "district", "year", "rainfall_mm"])


def load_elections() -> pd.DataFrame | None:
    return _read_if_exists(ELECTIONS_STUB, ["state", "year", "is_election_year", "months_to_election"])


def _upper(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    for col in ("state", "district"):
        if col in df.columns:
            df[col] = df[col].astype(str).str.upper().str.strip()
    return df


def join_external(df: pd.DataFrame) -> pd.DataFrame:
    """Merge available external context. Missing files are tolerated — downstream
    feature engineering checks `col in df.columns` and falls back to safe defaults.
    """
    out = df.copy()

    census = load_census()
    if census is not None:
        out = out.merge(_upper(census), on=["state", "district"], how="left")

    rainfall = load_rainfall()
    if rainfall is not None:
        out = out.merge(_upper(rainfall), on=["state", "district", "year"], how="left")

    elections = load_elections()
    if elections is not None:
        out = out.merge(_upper(elections), on=["state", "year"], how="left")

    return out
