"""PM-KISAN ingestion stub.

Phase 6.1 roadmap slot. The scraper itself is not wired — pmkisan.gov.in
requires session-based navigation that needs a human-in-the-loop first pass.
What is wired:

- Canonical column mapping expectation (see docstring below)
- Path: data/raw/pm_kisan.csv (declared in ml.ingest.registry)
- Downstream (preprocess / features / train / score) is scheme-agnostic, so
  once a CSV with the canonical columns lands at the declared path,
  ``python -m ml.train --scheme PM-KISAN`` will train a PM-KISAN model.

Expected canonical columns (after ``_canonicalize_columns``):
    year, state, district, funds, households_worked

For PM-KISAN, ``households_worked`` stands in for beneficiary-household count
and ``funds`` for total disbursement — the feature pipeline treats them the
same way: per-household and per-capita ratios, YoY growth, neighbour deviation.
"""

from __future__ import annotations

from pathlib import Path

import pandas as pd

from ml.ingest.base import read_scheme_csv


def read(path: str | Path) -> pd.DataFrame:
    return read_scheme_csv(path, scheme="PM-KISAN")
