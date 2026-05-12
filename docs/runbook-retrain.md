# Runbook — Quarterly retrain

Phase 6.2. Runs first week of each fiscal quarter: **Apr 1, Jul 1, Oct 1, Jan 1**.

## Owner

Rotating between maintainers. Whoever is on-call that week. Record in
`CHANGELOG.md` who ran it.

## Schedule

- **Cron (recommended):** `0 3 1 1,4,7,10 *` (03:00 UTC, 1st of Jan/Apr/Jul/Oct)
- **Invocation:** `python -m backend.jobs.retrain_cron`
- **Restrict to one scheme:** `python -m backend.jobs.retrain_cron --scheme MGNREGA`

The job reads active schemes from the `schemes` table and retrains each. Model
artifacts land in `ml/artifacts/leakwatch-<slug>-v<version>.pkl`; the latest
is loaded automatically by `ml.registry.load_latest`.

## Pre-checks

1. Pull the latest yearly data dump into `data/raw/<scheme>.csv`. Keep the
   previous quarter's file around as `data/raw/<scheme>.prev.csv` in case of
   rollback.
2. Bump `MODEL_VERSION` in `ml/config.py` if feature set, ensemble weights,
   or preprocessing changed. Patch bump (0.1.0 → 0.1.1) for data-only
   refreshes; minor bump (0.1.x → 0.2.0) for model/feature changes.
3. Run `pytest tests/` — must be green before retraining.

## Run

```bash
python -m backend.jobs.retrain_cron
```

Output is a JSON summary of (scheme, ok, returncode, stderr_tail). Non-zero
exit if any scheme failed. The cron invalidates the in-process cache.

## Post-checks

1. **Drift diff (the important one).** For each scheme, compare the new
   artifact's `train_stats` against the previous one. Pay attention to
   `feature_baseline` — if any feature's mean shifted > 20% without a policy
   change, investigate before publishing.
2. **Band-change diff.** Re-score with `python -m ml.score --scheme <name>`
   and diff `data/processed/scores-<name>.csv` against the previous quarter.
   Expect ~5–10% of districts to shift one band; more than that suggests a
   data or model issue.
3. **Precision@100 check.** Hit `GET /api/methodology/metrics`. Precision
   should not fall relative to last quarter — if it drops > 5 points,
   hold publication and investigate.
4. **Fairness spot-check.** Group top-100 flagged districts by state. No
   state should be over-represented by more than 2× its share of districts
   nationally.

## Publish

- Write a one-paragraph summary in `docs/CHANGELOG.md` describing:
  - Data range covered
  - Which districts changed bands (counts by direction)
  - Precision@100 delta
  - Any known regressions
- Tweet / post a condensed version (see Phase 6.3 outreach).

## Rollback

Model artifacts are versioned files. To roll back:

```bash
mv ml/artifacts/leakwatch-<scheme>-v<new>.pkl  ml/artifacts/_quarantine/
mv ml/artifacts/leakwatch-<scheme>-v<new>.json ml/artifacts/_quarantine/
```

`load_latest` will pick the highest remaining version. Restart the backend
process so the in-process artifact cache is refreshed.

## Failure modes

| Symptom | Likely cause | Fix |
|---|---|---|
| `FileNotFoundError: Raw scheme file not found` | Missing `data/raw/<scheme>.csv` | Pull the dump; re-run |
| `ValueError: missing required columns after rename` | Upstream portal changed the CSV header | Update `CANONICAL_COLUMNS` in `ml/config.py` |
| `load_latest` picks the old file | New artifact didn't persist | Check `ml/artifacts/` write permissions; re-run |
| Drift check flags every feature | Histogram-edge mismatch after a MODEL_VERSION bump | Expected on version bumps; reset baseline by retraining first, then diff from the next quarter forward |
