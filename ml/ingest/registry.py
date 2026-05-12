from __future__ import annotations

from pathlib import Path

import pandas as pd

from ml.config import MGNREGA_RAW, RAW_DIR
from ml.ingest.base import read_scheme_csv

SCHEME_RAW_PATHS: dict[str, Path] = {
    "MGNREGA": MGNREGA_RAW,
    "PM-KISAN": RAW_DIR / "pm_kisan.csv",
}


def load_raw(scheme: str) -> pd.DataFrame:
    key = scheme.upper()
    if key not in SCHEME_RAW_PATHS:
        raise ValueError(
            f"No raw path wired for scheme={scheme}. "
            f"Known schemes: {sorted(SCHEME_RAW_PATHS)}"
        )
    return read_scheme_csv(SCHEME_RAW_PATHS[key], scheme=key)
