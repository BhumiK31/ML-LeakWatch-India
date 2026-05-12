# Phase 2 — Backend API

**Duration:** 4 days (Days 6–9)
**Goal:** A FastAPI service that serves precomputed scores to the frontend, supports live CSV scoring, and exposes admin endpoints for retraining.

## Design principles

- **Precomputed by default, live when needed.** The map endpoint serves from DB; `/score-csv` runs the model live.
- **Read-heavy.** Expect 90% GET traffic. Cache aggressively with Redis.
- **Stateless API.** Workers can scale horizontally; state lives in Postgres.
- **Typed everything.** Pydantic schemas mirror frontend TypeScript types (generate via OpenAPI).

## File layout

```
backend/
├── main.py                 FastAPI app, CORS, middleware, startup
├── config.py               settings via pydantic-settings
├── db.py                   SQLAlchemy engine + session
├── models.py               ORM models
├── schemas.py              Pydantic request/response
├── deps.py                 shared dependencies (db session, current user)
├── routers/
│   ├── districts.py
│   ├── scores.py
│   ├── leaderboard.py
│   ├── timeseries.py
│   ├── compare.py
│   ├── upload.py
│   ├── auth.py
│   ├── admin.py
│   └── export.py
├── services/
│   ├── scorer.py           wraps ml/ pipeline for live inference
│   ├── report_gen.py       WeasyPrint PDF generation
│   ├── cache.py            Redis helpers
│   └── geo.py              GeoJSON + PostGIS helpers
├── middleware/
│   ├── rate_limit.py
│   └── logging.py
├── migrations/             Alembic
├── tests/
│   ├── conftest.py
│   ├── test_districts.py
│   ├── test_scores.py
│   └── test_upload.py
└── README.md
```

## 2.1 Database schema (Postgres + PostGIS)

```sql
schemes           (id, slug, name, description, active)
states            (id, code, name, geometry)
districts         (id, state_id, code, name, geometry, population, rural_pct)
yearly_data       (id, scheme_id, district_id, year, funds, households_worked,
                   source_url, ingested_at)
scores            (id, scheme_id, district_id, year, risk_score, band,
                   model_version, computed_at, reason, shap_json)
users             (id, email, password_hash, role, created_at)
api_keys          (id, user_id, key_hash, name, created_at, last_used_at)
audit_logs        (id, user_id, action, payload, created_at)
uploaded_datasets (id, user_id, filename, status, row_count, uploaded_at)
alert_subscriptions (id, user_id, filter_json, threshold, last_notified_at)
annotations       (id, district_id, user_id, note, created_at, moderated)
```

Indexes: `(scheme_id, year)` on `scores`, `(district_id, year)` on `yearly_data`, GIST on geometries.

## 2.2 Endpoints

### Public (no auth)
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/schemes` | List all schemes |
| GET | `/api/states` | List states + GeoJSON |
| GET | `/api/districts` | List districts (paginated) |
| GET | `/api/districts/{id}` | Full district detail + latest score |
| GET | `/api/scores` | Filter: `?scheme=&year=&state=&min_risk=` — used by map |
| GET | `/api/leaderboard?n=50&scheme=&year=` | Top-N flagged |
| GET | `/api/timeseries/{district_id}?scheme=` | Funds/households/score over years |
| GET | `/api/compare?d1=&d2=&scheme=` | Side-by-side payload |
| GET | `/api/export/pdf/{district_id}` | Audit PDF |
| GET | `/api/export/csv?scheme=&year=` | CSV dump of filtered scores |
| GET | `/api/health` | Health check |
| GET | `/api/methodology` | Model version + feature list |

### Authenticated (JWT)
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Issue JWT |
| POST | `/api/auth/register` | Create account |
| POST | `/api/score-csv` | Upload CSV, return scored CSV |
| POST | `/api/annotations` | Leave a note on a district |
| POST | `/api/alerts/subscribe` | Email alert when threshold crossed |

### Admin only
| Method | Path | Purpose |
|---|---|---|
| POST | `/api/admin/retrain` | Kick off retrain job |
| POST | `/api/admin/ingest` | Bulk upload new scheme data |
| GET | `/api/admin/jobs` | List background jobs |
| POST | `/api/admin/annotations/{id}/moderate` | Approve/reject notes |

## 2.3 Schemas (Pydantic excerpt)

```python
class DistrictOut(BaseModel):
    id: int
    name: str
    state: str
    population: int | None
    latest_score: ScoreOut | None
    geometry: dict   # GeoJSON

class ScoreOut(BaseModel):
    year: int
    risk_score: float
    band: Literal["low", "moderate", "high", "critical"]
    reason: str
    top_factors: list[ShapFactor]
    model_version: str
```

OpenAPI spec auto-generated at `/docs` and `/openapi.json`. Frontend runs `openapi-typescript` against it to produce typed client.

## 2.4 Services

### `scorer.py`
- Loads model artifact at startup from `MODEL_PATH` env
- `score_dataframe(df) -> list[ScoreOut]` for live CSV scoring
- Lazy-reload when model version file changes

### `report_gen.py`
- WeasyPrint template renders district detail + charts → PDF
- Charts pre-rendered as SVG via matplotlib

### `cache.py`
- Redis with 10-min TTL on map/leaderboard queries
- Invalidated on new `score` row insert (pub/sub)

## 2.5 Background jobs

Use **RQ** (Redis Queue) or **Celery**:
- `retrain_model(scheme)` — calls `ml.train` module
- `score_uploaded_csv(dataset_id)` — parses upload, scores, emails user
- `send_alert_emails()` — cron every hour, checks thresholds

## 2.6 Security

- Argon2 password hashing
- JWT with 1-hour access + 7-day refresh
- Rate limit: 60 req/min unauth, 600 req/min authed, via `slowapi`
- CORS locked to `FRONTEND_URL` env var
- CSRF: not needed (token auth, no cookies)
- Input validation via Pydantic on every endpoint
- File upload: max 10 MB, csv mimetype check, virus scan via `clamav` (optional)

## 2.7 Observability

- Structured JSON logs (`structlog`)
- `/metrics` endpoint (Prometheus format) via `prometheus-fastapi-instrumentator`
- Sentry SDK for error tracking
- Request ID middleware

## Deliverables

1. FastAPI app running locally at `localhost:8000`
2. Postgres schema + Alembic migrations
3. All public endpoints implemented + tested
4. JWT auth working end-to-end
5. `/score-csv` accepts MGNREGA-format CSV and returns scored output
6. PDF export for any district
7. OpenAPI spec published at `/docs`
8. ≥80% test coverage

## Task checklist

- [ ] Scaffold FastAPI app + config
- [ ] Write SQLAlchemy models + Alembic initial migration
- [ ] Seed DB with MGNREGA data + scores from Phase 1
- [ ] Implement public read endpoints (`/districts`, `/scores`, `/leaderboard`, `/timeseries`, `/compare`)
- [ ] Wire in PostGIS for GeoJSON
- [ ] Add Redis caching layer
- [ ] Implement auth (register, login, JWT)
- [ ] Implement `/score-csv` with background job
- [ ] Implement PDF + CSV export
- [ ] Implement admin endpoints
- [ ] Add rate limiting + CORS
- [ ] Write pytest suite (fixtures, factory boy for data)
- [ ] Set up Sentry + structured logging
- [ ] Write `backend/README.md` with curl examples

## Acceptance criteria

- `docker-compose up backend` boots the API with Postgres + Redis
- `curl localhost:8000/api/scores?scheme=MGNREGA&year=2024` returns JSON
- `/docs` shows full Swagger UI with every endpoint
- Uploading a 10k-row CSV to `/score-csv` completes in <30s
- `pytest backend/tests/ --cov` shows ≥80%
- All endpoints have rate limits and structured logs

## Dependencies

- Phase 0 (repo structure)
- Phase 1 (trained model artifact + scored data to seed DB)

## Out of scope

- Frontend integration (Phase 3)
- Email delivery pipeline (Phase 4 — alerts)
- Production deployment (Phase 5)
