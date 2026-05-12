"""Seed the backend DB from Phase 1 outputs.

- schemes: from ml.config.SCHEME_LIST
- states + districts: from the raw MGNREGA CSV (post-preprocess)
- yearly_data: from the same preprocessed frame
- scores: from data/processed/scores-<scheme>-<year>.csv (written by ml.score)
"""

from __future__ import annotations

import argparse
import glob
import logging
from pathlib import Path

import pandas as pd
from sqlalchemy.orm import Session

from backend.config import PROJECT_ROOT
from backend.db import SessionLocal, init_db
from backend.models import District, Score, Scheme, State, YearlyData
from ml.config import MGNREGA_RAW, MODEL_VERSION, SCHEME_LIST
from ml.ingest import read_scheme_csv
from ml.preprocess import preprocess

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger("backend.seed")


def _state_code(name: str) -> str:
    return "".join(w[0] for w in name.split())[:6].upper() or name[:6].upper()


def _allocate_state_code(base: str, used: set[str]) -> str:
    if base not in used:
        return base
    # Initial-collisions like "ANDHRA PRADESH" → AP and "ARUNACHAL PRADESH" → AP
    # are common; suffix with an integer until unique, keeping within the
    # VARCHAR(8) column width.
    for i in range(1, 1000):
        candidate = f"{base[:6]}{i}"
        if candidate not in used:
            return candidate
    raise RuntimeError(f"Could not allocate a unique state code from base {base!r}")


def _ensure_schemes(db: Session) -> dict[str, Scheme]:
    out: dict[str, Scheme] = {}
    for slug in SCHEME_LIST:
        existing = db.query(Scheme).filter_by(slug=slug).one_or_none()
        if existing:
            out[slug] = existing
            continue
        s = Scheme(
            slug=slug,
            name=slug,
            description=f"{slug} rural scheme",
            active=True,
        )
        db.add(s)
        out[slug] = s
    db.flush()
    return out


def _ensure_states_and_districts(
    db: Session, df: pd.DataFrame
) -> tuple[dict[str, State], dict[tuple[str, str], District]]:
    state_cache: dict[str, State] = {}
    district_cache: dict[tuple[str, str], District] = {}

    used_codes: set[str] = {s.code for s in db.query(State).all()}
    for state_name in df["state"].unique():
        existing = db.query(State).filter_by(name=state_name).one_or_none()
        if existing:
            state_cache[state_name] = existing
            used_codes.add(existing.code)
            continue
        code = _allocate_state_code(_state_code(state_name), used_codes)
        used_codes.add(code)
        s = State(code=code, name=state_name)
        db.add(s)
        state_cache[state_name] = s
    db.flush()

    pairs = df[["state", "district"]].drop_duplicates()
    for _, row in pairs.iterrows():
        state_name, district_name = row["state"], row["district"]
        state = state_cache[state_name]
        existing = (
            db.query(District).filter_by(state_id=state.id, name=district_name).one_or_none()
        )
        if existing:
            district_cache[(state_name, district_name)] = existing
            continue
        d = District(state_id=state.id, name=district_name)
        db.add(d)
        district_cache[(state_name, district_name)] = d
    db.flush()
    return state_cache, district_cache


def _seed_yearly(
    db: Session,
    df: pd.DataFrame,
    schemes: dict[str, Scheme],
    districts: dict[tuple[str, str], District],
) -> int:
    inserted = 0
    existing_keys = {
        (row.scheme_id, row.district_id, row.year)
        for row in db.query(
            YearlyData.scheme_id, YearlyData.district_id, YearlyData.year
        ).all()
    }
    for _, row in df.iterrows():
        scheme = schemes.get(row["scheme"])
        district = districts.get((row["state"], row["district"]))
        if not scheme or not district:
            continue
        key = (scheme.id, district.id, int(row["year"]))
        if key in existing_keys:
            continue
        db.add(
            YearlyData(
                scheme_id=scheme.id,
                district_id=district.id,
                year=int(row["year"]),
                funds=float(row["funds"]),
                households_worked=int(row["households_worked"]),
            )
        )
        inserted += 1
    return inserted


def _seed_scores(
    db: Session,
    schemes: dict[str, Scheme],
    districts: dict[tuple[str, str], District],
) -> int:
    processed_dir = PROJECT_ROOT / "data" / "processed"
    files = sorted(glob.glob(str(processed_dir / "scores-*.csv")))
    if not files:
        logger.warning("No scored CSVs found under %s — skipping scores seed", processed_dir)
        return 0

    inserted = 0
    existing_keys = {
        (row.scheme_id, row.district_id, row.year)
        for row in db.query(Score.scheme_id, Score.district_id, Score.year).all()
    }
    for fp in files:
        df = pd.read_csv(fp)
        for _, row in df.iterrows():
            scheme_slug = str(row["scheme"]).upper()
            scheme = schemes.get(scheme_slug)
            district = districts.get((str(row["state"]).upper(), str(row["district"]).upper()))
            if not scheme or not district:
                continue
            key = (scheme.id, district.id, int(row["year"]))
            if key in existing_keys:
                continue
            raw_reason = row.get("reason")
            reason = None if pd.isna(raw_reason) else str(raw_reason).strip() or None
            raw_shap = row.get("shap_json")
            shap_json = "{}" if pd.isna(raw_shap) else str(raw_shap)
            db.add(
                Score(
                    scheme_id=scheme.id,
                    district_id=district.id,
                    year=int(row["year"]),
                    risk_score=float(row["risk_score"]),
                    band=str(row["band"]),
                    model_version=MODEL_VERSION,
                    reason=reason,
                    shap_json=shap_json,
                )
            )
            existing_keys.add(key)
            inserted += 1
    return inserted


def run(raw_path: Path | None = None) -> dict[str, int]:
    init_db()
    raw_path = raw_path or Path(MGNREGA_RAW)
    if not raw_path.exists():
        raise FileNotFoundError(f"Raw scheme file missing: {raw_path}")

    raw = read_scheme_csv(raw_path, scheme="MGNREGA")
    clean = preprocess(raw)

    with SessionLocal() as db:
        schemes = _ensure_schemes(db)
        _, districts = _ensure_states_and_districts(db, clean)
        yearly_count = _seed_yearly(db, clean, schemes, districts)
        score_count = _seed_scores(db, schemes, districts)
        db.commit()

    # Compute geospatial hotspots from the freshly seeded scores so the
    # /api/hotspots endpoint and the Explore map's hotspot toggle have data.
    # Failures here are not fatal — the dashboard still works without them.
    hotspot_count = 0
    try:
        from ml.hotspots import run as run_hotspots

        result = run_hotspots()
        hotspot_count = int(result.get("clusters", 0))
    except Exception as exc:  # noqa: BLE001
        logger.warning("hotspot computation skipped: %s", exc)

    summary = {
        "schemes": len(schemes),
        "states": len({s for s in clean["state"].unique()}),
        "districts": len({(s, d) for s, d in zip(clean["state"], clean["district"])}),
        "yearly_inserted": yearly_count,
        "scores_inserted": score_count,
        "hotspots": hotspot_count,
    }
    logger.info("seed complete: %s", summary)
    return summary


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--raw", type=Path, default=None)
    args = parser.parse_args()
    run(args.raw)


if __name__ == "__main__":
    main()
