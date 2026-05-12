# csv-reference

Duplicates of every CSV used in the project, copied here for easy reference.
**This folder is not consumed by the app** — it's a reading-room snapshot.

Filenames are flattened from the original paths (`/` → `_`) so the source is
always recoverable from the filename.

On a fresh clone, gitignored paths like `data/raw/` are empty. Run
`python -m tools.hydrate_data` to copy every snapshot below back to its
canonical path so the ML pipeline can run.

## Sources

| File | Source path | Role |
|---|---|---|
| `data_raw_mgnrega.csv` | `data/raw/mgnrega.csv` | Raw MGNREGA spending input the ML pipeline ingests. |
| `data_raw_mgnrega_national.csv` | `data/raw/mgnrega_national.csv` | Full-India variant of the same export. |
| `data_processed_scores-mgnrega-2026.csv` | `data/processed/scores-mgnrega-2026.csv` | Output of `python -m ml.score` — per-district risk score, band, reason, SHAP factors. Seeded into the backend DB. |
| `data_external_rti_authorities.csv` | `data/external/rti_authorities.csv` | State PIO directory used by the RTI letter generator. |
| `docs_data-templates_census.csv` | `docs/data-templates/census.csv` | Template showing the expected schema for a census join. |
| `docs_data-templates_rainfall.csv` | `docs/data-templates/rainfall.csv` | Template for the rainfall join. |
| `docs_data-templates_elections.csv` | `docs/data-templates/elections.csv` | Template for the election-year flag join. |
| `docs_data-templates_name_aliases.csv` | `docs/data-templates/name_aliases.csv` | District/state name canonicalisation map. |
| `tests_fixtures_mgnrega.csv` | `tests/fixtures/mgnrega.csv` | Real-world fixture used by `tests/test_real_fixture.py`. |
| `tests_fixtures_tiny.csv` | `tests/fixtures/tiny.csv` | Synthetic tiny fixture for unit tests. |

## Refreshing

These are static copies as of the commit you're looking at. To regenerate:

```bash
rm csv-reference/*.csv
# then re-copy from the paths in the table above
```
