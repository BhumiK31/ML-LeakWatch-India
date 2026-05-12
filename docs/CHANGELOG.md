# Changelog

Newest entries first. One entry per model version or operational event worth
publishing. Keep each entry short: what changed, why, and who it affects.

Format:

```
## vX.Y.Z — YYYY-MM-DD

- **Scope:** model | data | infra | docs
- **Schemes:** MGNREGA | PM-KISAN | …
- **Summary:** one paragraph
- **Band changes:** N districts up, M districts down (± since previous version)
- **Precision@100:** value (delta vs previous)
- **Known regressions:** …
- **Owner:** @handle
```

---

## v0.1.0 — 2026-04-20

- **Scope:** model + infra (initial launch)
- **Schemes:** MGNREGA (FY 2021–2025)
- **Summary:** First public release. Isolation Forest + LOF ensemble,
  13 engineered features, SHAP-based per-row explanations. See
  [model-card.md](model-card.md) for the full details.
- **Band changes:** n/a (initial version)
- **Precision@100:** n/a (no labels yet — to be populated as outcome data
  accumulates)
- **Known regressions:** autoencoder ensemble slot not shipped; small training
  set (170 rows).
- **Owner:** TBD
