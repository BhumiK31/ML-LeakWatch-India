# LeakWatch — Documentation

LeakWatch is a civic-tech platform that detects fund leakage and anomalies in Indian government welfare schemes (starting with MGNREGA). It combines a Python ML pipeline, a FastAPI backend, and a Next.js frontend into an end-to-end product aimed at journalists, RTI activists, auditors, and researchers.

## Phase index

| Phase | File | Focus |
|---|---|---|
| 0 | [phase-0-foundation.md](phase-0-foundation.md) | Repo restructure, tooling, CI |
| 1 | [phase-1-ml-pipeline.md](phase-1-ml-pipeline.md) | Preprocess, features, models, SHAP |
| 2 | [phase-2-backend.md](phase-2-backend.md) | FastAPI, DB schema, endpoints |
| 3 | [phase-3-frontend.md](phase-3-frontend.md) | Next.js 15 app, pages, components |
| 4 | [phase-4-differentiators.md](phase-4-differentiators.md) | Journalist mode, RTI helper, alerts |
| 5 | [phase-5-quality-deploy.md](phase-5-quality-deploy.md) | Testing, observability, deploy |
| 6 | [phase-6-post-launch.md](phase-6-post-launch.md) | New schemes, retraining, outreach |

## Target architecture

```
LeakWatch/
├── backend/         FastAPI + ML serving
├── frontend/        Next.js 15
├── ml/              Training pipeline
├── data/            Raw + processed datasets
├── notebooks/       EDA experiments
├── infra/           docker-compose, deploy manifests
└── docs/            These files
```

## Thin-slice philosophy

Ship a working end-to-end slice first (MGNREGA + Isolation Forest + 3 endpoints + map + drill-down), then expand. Do not build all six phases in parallel — each phase should produce a demo-able increment.

## How to read these docs

Each phase file contains: **goal, deliverables, file layout, task checklist, acceptance criteria, dependencies**. Treat the checklists as ordered — later items usually assume earlier ones are done.
