# LeakWatch Backend

FastAPI service that serves precomputed scores to the frontend and runs live CSV scoring via the `ml/` pipeline.

## Quick start

```bash
pip install -r requirements.txt

# Shortcut: hydrate CSVs + train + score + seed in one go. Idempotent.
tools/bootstrap.sh
# Or run the steps individually:
#   python -m tools.hydrate_data        # restore gitignored CSVs from csv-reference/
#   python -m ml.train --scheme MGNREGA # Phase 1 — produces model artifact
#   python -m ml.score --scheme MGNREGA # Phase 1 — writes data/processed/scores-*.csv
#   python -m backend.seed              # Loads scheme/districts/yearly/scores into SQLite

uvicorn backend.main:app --reload     # Serve at http://localhost:8000
```

OpenAPI docs: http://localhost:8000/docs

## Configuration

All settings come from env vars (or `.env`). Defaults are dev-safe:

| Var | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `sqlite:///backend/leakwatch.db` | Swap to `postgresql://…` in Phase 5 |
| `CORS_ORIGINS` | `["http://localhost:3000", "http://localhost:5173"]` | Frontend origins |
| `RATE_LIMIT_ANON` | `60/minute` | slowapi throttle per IP |
| `UPLOAD_MAX_BYTES` | `10485760` | `/score-csv` upload cap |

## Endpoints

```bash
curl http://localhost:8000/api/health
curl http://localhost:8000/api/schemes
curl http://localhost:8000/api/states
curl 'http://localhost:8000/api/districts?per_page=10'
curl http://localhost:8000/api/districts/4
curl 'http://localhost:8000/api/scores?scheme=MGNREGA&year=2026&min_risk=60'
curl 'http://localhost:8000/api/leaderboard?n=25&scheme=MGNREGA&year=2026'
curl 'http://localhost:8000/api/timeseries/4?scheme=MGNREGA'
curl 'http://localhost:8000/api/compare?d1=4&d2=5&scheme=MGNREGA'
curl http://localhost:8000/api/methodology
curl -OJ 'http://localhost:8000/api/export/csv?scheme=MGNREGA&year=2026'
curl -OJ http://localhost:8000/api/export/pdf/4

curl -X POST http://localhost:8000/api/score-csv -F 'file=@data/raw/mgnrega.csv' -OJ
```

## Tests

```bash
python -m pytest backend/tests/ --cov=backend --cov-report=term
```

## Notes on scope

- **Redis** — the `services/cache.py` module is an in-process TTL dict for now. Drop in a Redis client in Phase 5.
- **Celery / RQ** — retraining and CSV scoring run as FastAPI `BackgroundTasks` plus inline processing.
- **PostGIS** — SQLite stores GeoJSON as TEXT; the `State.geometry` / `District.geometry` fields are ready for real PostGIS geometries when the DB flips to Postgres.
- **Alembic migrations** — dep is installed, but the schema bootstraps via `Base.metadata.create_all`. Generate the first migration before Phase 5 deploy.
