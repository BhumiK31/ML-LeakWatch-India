from __future__ import annotations

import logging
from datetime import datetime
from pathlib import Path

import pandas as pd
from pydantic import BaseModel, Field

from ml.config import CANONICAL_COLUMNS

logger = logging.getLogger("ml.ingest")

# Indian financial-year convention: ``fin_year=N`` represents FY (N-1)–N,
# i.e., April (N-1) through March N. So ``fin_year=2024`` covers Apr 2023 to
# Mar 2024. Source: en.wikipedia.org/wiki/Fiscal_year#India ("FY 2026-27 may
# also be called FY 2027 ... on the basis of the ending year"). The ml/
# pipeline treats the integer ``year`` column under this convention
# everywhere; if a future export ever uses the *starting* year instead,
# downstream features that compare year-on-year would be off by one.
FIN_YEAR_CONVENTION = "ending"  # informational; used by docs and asserts


class SchemeRow(BaseModel):
    year: int = Field(ge=2000, le=2100)
    state: str
    district: str
    funds: float = Field(ge=0)
    households_worked: int = Field(ge=0)
    scheme: str


REQUIRED_CANONICAL = set(CANONICAL_COLUMNS.values())


def _strip_whitespace(df: pd.DataFrame) -> pd.DataFrame:
    """Trim whitespace on column names and on object-typed cell values.

    Source CSVs from nrega.nic.in are pretty-printed with padded headers and
    space-aligned string values, which silently breaks downstream column-name
    matching. Normalising once at ingest fixes the whole pipeline.
    """
    df = df.copy()
    df.columns = df.columns.str.strip()
    obj_cols = df.select_dtypes(include="object").columns
    for col in obj_cols:
        df[col] = df[col].str.strip()
    return df


def _canonicalize_columns(df: pd.DataFrame) -> pd.DataFrame:
    renamed = df.rename(columns=CANONICAL_COLUMNS)
    missing = REQUIRED_CANONICAL - set(renamed.columns)
    if missing:
        raise ValueError(
            f"Ingest failed — missing required columns after rename: {sorted(missing)}. "
            f"Saw: {list(df.columns)}"
        )
    return renamed


def read_scheme_csv(path: str | Path, scheme: str) -> pd.DataFrame:
    path = Path(path)
    if not path.exists():
        raise FileNotFoundError(f"Raw scheme file not found: {path}")

    df = pd.read_csv(path, skipinitialspace=True)
    df = _strip_whitespace(df)
    df = _canonicalize_columns(df)
    df["scheme"] = scheme
    df = df[["scheme", "year", "state", "district", "funds", "households_worked"]].copy()

    validate_rows(df)
    return df


def validate_rows(df: pd.DataFrame) -> None:
    """Vectorised schema check over the full frame.

    Per-row Pydantic on 18k rows is wasteful, and sampling can miss real
    violations. These pandas asserts cover the same constraints as ``SchemeRow``
    in one pass.
    """
    required = {"scheme", "year", "state", "district", "funds", "households_worked"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"validate_rows: missing columns {sorted(missing)}")

    null_counts = df[list(required)].isna().sum()
    if null_counts.any():
        bad = null_counts[null_counts > 0].to_dict()
        raise ValueError(f"validate_rows: null values in required columns: {bad}")

    if not df["year"].between(2000, 2100).all():
        bad_years = df.loc[~df["year"].between(2000, 2100), "year"].unique().tolist()
        raise ValueError(f"validate_rows: year out of [2000, 2100]: {bad_years[:5]}")

    # Indian FY ending convention: an FY labelled N closes on 31 March of
    # year N. The latest FY that can possibly exist as completed data is the
    # one whose closing March has passed. After 31 March the next FY can also
    # appear in partial form, so allow current_year + 1 as a soft ceiling.
    today = datetime.utcnow()
    max_plausible_fy = today.year + (1 if today.month >= 4 else 0)
    future_years = df.loc[df["year"] > max_plausible_fy + 1, "year"].unique().tolist()
    if future_years:
        raise ValueError(
            f"validate_rows: fin_year > {max_plausible_fy + 1} is implausible "
            f"under the FY-ending convention (today={today.date()}). "
            f"Saw: {sorted(future_years)[:5]}"
        )
    if df["year"].max() > max_plausible_fy:
        logger.warning(
            "validate_rows: data contains fin_year=%d which is in the future "
            "under the FY-ending convention (current FY ends Mar %d). "
            "Treat those rows as partial-year data.",
            int(df["year"].max()),
            max_plausible_fy,
        )

    if (df["funds"] < 0).any():
        raise ValueError(
            f"validate_rows: {(df['funds'] < 0).sum()} row(s) with negative funds"
        )

    if (df["households_worked"] < 0).any():
        raise ValueError(
            f"validate_rows: {(df['households_worked'] < 0).sum()} row(s) with negative households_worked"
        )
