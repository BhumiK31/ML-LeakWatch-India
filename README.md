# LeakWatch

LeakWatch is a civic-tech platform that detects fund leakage and anomalies in
Indian government welfare schemes, starting with **MGNREGA**. It combines a
Python ML pipeline, a FastAPI backend, and a Next.js frontend into an
end-to-end product for journalists, RTI activists, auditors, and researchers.

## Why

Welfare spending data is public but illegible: millions of rows across
districts and years, no baseline, no context. LeakWatch compares each district
against its peers and its own history, flags statistical outliers, and
explains *why* a flag fired in plain language — so a non-technical user can
go from "this district looks off" to a filed RTI in under an hour.

## Architecture

```
┌─────────────┐     ┌──────────────┐     ┌────────────┐
│  Next.js    │────▶│   FastAPI    │────▶│ Postgres   │
│  frontend   │     │   backend    │     │ + Redis    │
└─────────────┘     └──────┬───────┘     └────────────┘
                           │
                           ▼
                    ┌──────────────┐
                    │  ml/ models  │
                    │  (sklearn,   │
                    │   SHAP)      │
                    └──────────────┘
```

Repo layout:

```
LeakWatch/
├── backend/       FastAPI + ML serving (Phase 2)
├── frontend/      Next.js 15 app (Phase 3)
├── ml/            Training pipeline (preprocess, features, train, explain)
├── data/          raw / processed / external datasets
├── notebooks/     EDA experiments
├── infra/         docker-compose, Dockerfiles
├── tests/         pytest suite
└── docs/          phase-by-phase build plan
```

## Quickstart

Requires Python 3.10+, Docker, Node 20+ (for later phases).

```bash
# 1. Clone
git clone <repo> && cd LeakWatch

# 2. Python env
python -m venv venv && source venv/bin/activate
pip install -r requirements-dev.txt

# 3. Environment
cp .env.example .env

# 4. One-shot bootstrap: hydrate CSVs, train, score, seed the backend DB.
#    Idempotent. Use `--skip-train` to reuse the existing model artifact.
tools/bootstrap.sh

# 5. Local infra (Postgres + Redis)
docker compose -f infra/docker-compose.yml up -d

# 6. Run EDA / sanity-check
python main.py

# 7. Tests
pytest
```

## Documentation

See [docs/README.md](docs/README.md) for the full phased build plan.

## Data

- **MGNREGA** — public expenditure and household-worked figures, per
  district per financial year. Source: [https://nrega.nic.in/](https://nrega.nic.in/).
  Raw file lives at `data/raw/mgnrega.csv` (not committed by default — a
  flat-named snapshot is kept in [`csv-reference/`](csv-reference/) and
  `python -m tools.hydrate_data` restores it on a fresh clone).

## License

TBD.
