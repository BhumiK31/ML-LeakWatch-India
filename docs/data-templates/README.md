# External data templates

The ML pipeline can join four optional external datasets to the MGNREGA
core. Without them, the pipeline still runs, but the corresponding features
(`fund_per_capita`, `rainfall_adjusted_demand`, `election_year_flag`) are
constant and dropped automatically at training time (see
`ml.train._select_active_features`).

To enrich the model, copy these templates to `data/external/` and populate
the rows. Schemas are checked at load time by `ml.join_external`; a missing
column will raise.

| Template | Destination | Columns | Source suggestions |
|---|---|---|---|
| `census.csv` | `data/external/census.csv` | `state, district, population, rural_pct, poverty_index` | Census of India 2011 (district-level totals); update with [Niti Aayog Multidimensional Poverty Index](https://www.niti.gov.in/) |
| `rainfall.csv` | `data/external/rainfall.csv` | `state, district, year, rainfall_mm` | [IMD district-level rainfall](https://imdpune.gov.in/) annual aggregates |
| `elections.csv` | `data/external/elections.csv` | `state, year, is_election_year, months_to_election` | Election Commission of India schedule pages; `year` follows the same FY-ending convention as the MGNREGA data |
| `name_aliases.csv` | `data/external/name_aliases.csv` | `alias, canonical` | Hand-curated. Use for renamed districts (e.g., AURANGABAD → CHATRAPATI SAMBHAJI NAGAR) so historical rows merge correctly |

## Conventions

- **State and district names**: UPPERCASE, no leading/trailing whitespace.
  The pipeline canonicalises both before merge, so any casing in the source
  works, but UPPERCASE matches the merge keys exactly.
- **`year` in `rainfall.csv` and `elections.csv`**: same Indian
  financial-year-ending convention as the MGNREGA `fin_year` column.
  `year=2024` means FY 2023-24 (April 2023 to March 2024).
- **`is_election_year`**: 0 or 1. `months_to_election` is signed: 0 for the
  election year itself, 6 for 6 months before, -6 for 6 months after.

## Running with external data populated

```bash
cp docs/data-templates/*.csv data/external/
# edit data/external/*.csv to add real rows for your districts
python -m ml.train --scheme MGNREGA
```

`_select_active_features` will report which previously-constant columns now
carry signal. Expect `fund_per_capita` to start contributing once
`census.csv` is populated for all districts in the training set.
