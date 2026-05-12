"""Hydrate gitignored data paths from the csv-reference snapshot.

``csv-reference/`` holds flat-named duplicates of every CSV used in the
project (see ``csv-reference/README.md``). On a fresh clone, paths like
``data/raw/`` are empty because they're gitignored, so the ML pipeline
fails with ``FileNotFoundError: Raw scheme file not found``. Running this
script copies each snapshot file back to its canonical path so
``python -m ml.train`` works out of the box.

Usage::

    python -m tools.hydrate_data           # copy missing files only
    python -m tools.hydrate_data --force   # overwrite existing files
    python -m tools.hydrate_data --list    # print the mapping and exit
"""

from __future__ import annotations

import argparse
import logging
import shutil
from pathlib import Path

logger = logging.getLogger("hydrate_data")

PROJECT_ROOT = Path(__file__).resolve().parent.parent
SNAPSHOT_DIR = PROJECT_ROOT / "csv-reference"

# Snapshot filename in csv-reference/ → canonical path relative to repo root.
# Mirrors the table in csv-reference/README.md — update both together.
MAPPING: dict[str, str] = {
    "data_raw_mgnrega.csv": "data/raw/mgnrega.csv",
    "data_raw_mgnrega_national.csv": "data/raw/mgnrega_national.csv",
    "data_processed_scores-mgnrega-2026.csv": "data/processed/scores-mgnrega-2026.csv",
    "data_external_rti_authorities.csv": "data/external/rti_authorities.csv",
    "docs_data-templates_census.csv": "docs/data-templates/census.csv",
    "docs_data-templates_rainfall.csv": "docs/data-templates/rainfall.csv",
    "docs_data-templates_elections.csv": "docs/data-templates/elections.csv",
    "docs_data-templates_name_aliases.csv": "docs/data-templates/name_aliases.csv",
    "tests_fixtures_mgnrega.csv": "tests/fixtures/mgnrega.csv",
    "tests_fixtures_tiny.csv": "tests/fixtures/tiny.csv",
}


def hydrate(*, force: bool = False) -> tuple[int, int, int]:
    copied = skipped = missing = 0
    for flat_name, rel_path in MAPPING.items():
        src = SNAPSHOT_DIR / flat_name
        dst = PROJECT_ROOT / rel_path
        if not src.exists():
            logger.warning("snapshot missing in csv-reference/: %s", flat_name)
            missing += 1
            continue
        if dst.exists() and not force:
            logger.info("skip (exists): %s", rel_path)
            skipped += 1
            continue
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
        logger.info("copied: %s -> %s", flat_name, rel_path)
        copied += 1
    return copied, skipped, missing


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Copy csv-reference/ snapshots to their canonical paths."
    )
    parser.add_argument(
        "--force",
        action="store_true",
        help="overwrite files that already exist at the canonical path",
    )
    parser.add_argument(
        "--list",
        action="store_true",
        help="print the snapshot -> canonical mapping and exit",
    )
    args = parser.parse_args()

    logging.basicConfig(level=logging.INFO, format="%(message)s")

    if args.list:
        for flat, rel in MAPPING.items():
            print(f"{flat}  ->  {rel}")
        return

    copied, skipped, missing = hydrate(force=args.force)
    logger.info(
        "done: %d copied, %d skipped, %d snapshots missing",
        copied,
        skipped,
        missing,
    )


if __name__ == "__main__":
    main()
