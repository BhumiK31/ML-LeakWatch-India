# Phase 5 — Quality & Deploy

**Duration:** 4 days (Days 22–25)
**Goal:** Take the working product from localhost to a publicly accessible, monitored, tested deployment.

## Design principles

- **Preview deploys on every PR.** Catch regressions visually, not just in CI logs.
- **Monitor what users feel.** Errors, latency, uptime — not just CPU.
- **Rollback in under 5 minutes.** Every deploy must be reversible.
- **Cheap to start.** Free tiers where possible; scale when traffic demands.

## 5.1 Testing strategy

### ML
- Unit tests on every feature function (shape, NaN handling, monotonicity where expected)
- **Golden-dataset regression:** fixed input CSV + expected scores JSON. A change must not move scores by >5% without an explicit bump.
- Property-based tests via `hypothesis` for preprocess idempotency

Target: 85% coverage on `ml/`.

### Backend
- Unit tests per service (`scorer`, `report_gen`, `cache`)
- Integration tests hitting real Postgres (test container) — not mocked
- Contract tests: validate every endpoint response against its Pydantic schema
- Auth tests: unauthenticated, expired token, role escalation attempts

Target: 80% coverage on `backend/`.

### Frontend
- **Playwright E2E** for 5 critical flows:
  1. Land on home → click district on map → see drill-down
  2. Filter map by year + state → URL reflects state → share URL → same view
  3. Upload CSV → download scored output
  4. Compare two districts
  5. Log in → subscribe to alert → see it in settings
- Vitest unit tests for pure utility functions (formatters, color scales)
- Visual regression via Playwright screenshots on the 3 most-visited pages
- Accessibility: `@axe-core/playwright` — zero violations on home, explore, district pages

### Load testing
- **k6** script simulating 500 concurrent users hitting `/api/scores` + `/api/districts/{id}`
- Target: p95 < 300ms, zero 5xx under this load

## 5.2 CI/CD pipeline

### GitHub Actions
```
.github/workflows/
├── ml.yml           → ruff, black, pytest on ml/**
├── backend.yml      → ruff, black, pytest + integration on backend/**
├── frontend.yml     → eslint, typecheck, vitest, playwright, lighthouse-ci
├── e2e.yml          → full-stack Playwright against preview deploy
└── deploy.yml       → on merge to main, deploy to prod
```

Every PR gets:
- ML + backend + frontend CI
- Vercel preview deploy for frontend
- Railway/Fly preview deploy for backend (ephemeral URL)
- Lighthouse CI comment with scores
- `@axe-core` accessibility report comment

Merge to `main` → auto-deploy to production.

## 5.3 Observability

### Errors
**Sentry** on both frontend + backend. Source maps uploaded on build. Release tagging with git SHA.

### Logs
Backend emits **structured JSON logs** via `structlog`. Shipped to **Better Stack** (or Logtail) free tier. Searchable by request ID, user ID, endpoint.

### Metrics
- Backend: `/metrics` endpoint (Prometheus format)
- Scraped by **Grafana Cloud** free tier
- Key dashboards: request rate, p50/p95/p99 latency per endpoint, error rate, DB pool usage, Redis hit rate, background job queue depth

### Uptime
**BetterStack Uptime** pinging `/api/health` every 60s from 3 regions. Pages on 2 consecutive failures.

### Frontend real-user monitoring
- Vercel Web Vitals → LCP, FID, CLS per page
- PostHog for product analytics (anonymized) — which pages, which filters, what's exported

## 5.4 Deployment

### Frontend → Vercel
- Next.js deploys natively
- Preview URL per PR
- Production: `leakwatch.in` + `www.leakwatch.in`
- Env vars via Vercel dashboard; secrets scoped to environment

### Backend → Fly.io
- Dockerfile-based deploy (`infra/backend.Dockerfile`)
- Auto-scale 1–3 machines in BOM region
- Rolling deploys with health check gate
- `fly.toml` in repo

Alternative: **Railway** (simpler, slightly more expensive).

### Database → Supabase
- Postgres + PostGIS enabled
- Daily automated backups (7-day retention on free tier)
- Connection pooling via pgbouncer
- Row-level security off for public data, on for user-owned tables

### Redis → Upstash
- Serverless Redis, pay-per-request
- TLS enabled
- Connection string in env

### Model artifacts → Cloudflare R2
- S3-compatible, zero egress fees
- Versioned folder: `r2://leakwatch-models/leakwatch-v0.1.0.pkl`
- Backend downloads on boot; rechecks every 10 min

### DNS + CDN
- Domain on Cloudflare (free tier)
- Frontend CDN via Vercel
- Backend fronted by Cloudflare DNS only (keep TLS termination on Fly)

## 5.5 Secrets management

- Never commit secrets (enforced by `gitleaks` pre-commit hook)
- Local dev: `.env` files, ignored by git
- Production: Vercel env vars (frontend), Fly secrets (backend), Supabase dashboard (DB)
- Rotate JWT secret quarterly or on any suspected compromise

## 5.6 Runbook

Create `docs/runbook.md` covering:
- How to roll back a bad deploy (one-line per platform)
- How to rotate JWT secret without invalidating all sessions
- How to retrigger model scoring after a data fix
- How to handle a Sentry alert spike
- How to restore DB from backup
- On-call rotation + escalation (even if it's just you + one friend)

## 5.7 Launch checklist

- [ ] Domain registered + DNS configured
- [ ] TLS certificates issued + auto-renewing
- [ ] All env vars set in production
- [ ] DB migrations applied in prod
- [ ] Seed data (MGNREGA scores) loaded
- [ ] Sentry DSN configured on both sides
- [ ] Uptime monitoring pinging `/api/health`
- [ ] Load test passes against staging
- [ ] Lighthouse scores meet targets
- [ ] All Playwright E2E green against prod URL (smoke suite)
- [ ] Privacy policy + terms of service pages published
- [ ] Legal review of "public-interest research" claims
- [ ] robots.txt + sitemap.xml live
- [ ] OpenGraph + Twitter Card meta on all pages
- [ ] `/developers` portal open for API key signups
- [ ] Pre-launch outreach list drafted (Phase 6)

## Deliverables

1. Green CI on every PR with preview deploys
2. Production deployment at `leakwatch.in` and `api.leakwatch.in`
3. Sentry + Grafana dashboards live and alerting
4. Runbook in repo
5. Load test report showing p95 < 300ms at 500 concurrent users
6. One successful rollback drill

## Acceptance criteria

- A new PR deploys preview frontend + backend within 5 min of merge
- `/api/health` returns 200 from three geographic regions continuously
- Killing a backend machine manually causes <30s of downtime (rolling restart)
- Restoring yesterday's DB backup into a staging env completes in <15 min
- Every endpoint has at least one Grafana panel tracking latency + error rate

## Dependencies

- Phases 0–4 complete
- Accounts created: Vercel, Fly.io, Supabase, Upstash, Cloudflare, Sentry, Grafana Cloud, BetterStack, PostHog, Resend

## Out of scope

- Multi-region DB replication (future, if traffic warrants)
- Kubernetes (overkill until tens of services)
- SOC 2 / ISO compliance (not applicable to open civic data)
