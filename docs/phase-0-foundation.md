# Phase 0 — Foundation

**Duration:** 1 day
**Goal:** Turn the current scratch repo into a proper monorepo with tooling, docs, and CI so every later phase has a clean base.

## Current state (pre-phase)

- `main.py` loads a CSV and prints
- `src/eda.py` + `src/features.py` have real code
- `src/preprocess.py`, `src/train.py`, `src/predict.py`, `src/explain.py` are empty stubs
- Empty `README.md`, empty `requirements.txt`
- One dataset: `data/mgnrega.csv`

## Target repo layout

```
LeakWatch/
├── backend/
│   └── (placeholder — filled in Phase 2)
├── frontend/
│   └── (placeholder — filled in Phase 3)
├── ml/
│   ├── __init__.py
│   ├── preprocess.py       (moved from src/)
│   ├── features.py         (moved from src/)
│   ├── train.py
│   ├── predict.py
│   ├── explain.py
│   ├── eda.py              (moved from src/)
│   └── config.py           (paths, constants)
├── data/
│   ├── raw/                (mgnrega.csv moves here)
│   ├── processed/
│   └── external/           (census, rainfall, elections)
├── notebooks/
├── infra/
│   ├── docker-compose.yml
│   ├── backend.Dockerfile
│   └── frontend.Dockerfile
├── docs/                   (these files)
├── .github/workflows/
│   ├── ci-ml.yml
│   ├── ci-backend.yml
│   └── ci-frontend.yml
├── .env.example
├── .gitignore
├── README.md
├── pyproject.toml          (ruff + black + pytest config)
└── requirements.txt
```

## Deliverables

1. Restructured repo matching the layout above
2. Filled `requirements.txt` (pandas, scikit-learn, shap, matplotlib, fastapi, uvicorn, sqlalchemy, pytest, ruff, black)
3. Filled `README.md` — problem statement, architecture diagram, quickstart, data source credit
4. `.env.example` with every env var the project will use
5. `docker-compose.yml` that boots a Postgres + Redis stack for local dev
6. GitHub Actions: `ci-ml.yml` runs ruff + pytest on `ml/**` changes; `ci-backend.yml` same for `backend/**`; `ci-frontend.yml` runs ESLint + typecheck + Playwright on `frontend/**`
7. Pre-commit hook: ruff + black + prettier

## Task checklist

- [ ] Create `ml/`, `backend/`, `frontend/`, `infra/`, `notebooks/` directories
- [ ] Move `src/*.py` → `ml/*.py` and update imports
- [ ] Move `data/mgnrega.csv` → `data/raw/mgnrega.csv` and update references
- [ ] Add `ml/config.py` with `DATA_DIR`, `MODEL_DIR`, `SCHEME_LIST` constants
- [ ] Write `pyproject.toml` with ruff, black, pytest config
- [ ] Write `requirements.txt` (pin versions)
- [ ] Write `requirements-dev.txt` (pytest, ruff, black, pre-commit)
- [ ] Write `README.md` with architecture diagram + quickstart
- [ ] Write `.env.example`
- [ ] Write `docker-compose.yml` (postgres, redis — backend/frontend added in later phases)
- [ ] Add `.github/workflows/*.yml`
- [ ] Add `.pre-commit-config.yaml`
- [ ] Verify `pytest` runs (even with zero tests) and CI passes

## Acceptance criteria

- A fresh clone + `pip install -r requirements.txt` + `pytest` works with zero errors
- `docker-compose up` starts Postgres + Redis
- `README.md` answers: *what is this, why does it exist, how do I run it*
- All three CI workflows pass green on an empty PR

## Dependencies

None — this is the first phase.

## Out of scope

- Writing actual ML or API code (Phases 1, 2)
- Kubernetes / production deploy manifests (Phase 5)
