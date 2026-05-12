from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent

DATA_DIR = PROJECT_ROOT / "data"
RAW_DIR = DATA_DIR / "raw"
PROCESSED_DIR = DATA_DIR / "processed"
EXTERNAL_DIR = DATA_DIR / "external"

MODEL_DIR = PROJECT_ROOT / "ml" / "artifacts"

MGNREGA_RAW = RAW_DIR / "mgnrega.csv"
NAME_ALIASES = EXTERNAL_DIR / "name_aliases.csv"
CENSUS_STUB = EXTERNAL_DIR / "census.csv"
RAINFALL_STUB = EXTERNAL_DIR / "rainfall.csv"
ELECTIONS_STUB = EXTERNAL_DIR / "elections.csv"

SCHEME_LIST = ["MGNREGA", "PM-KISAN"]

CANONICAL_COLUMNS = {
    "fin_year": "year",
    "state_name": "state",
    "district_name": "district",
    "Total_Exp": "funds",
    "Total_Households_Worked": "households_worked",
}

ID_COLS = ["scheme", "year", "state", "district"]

NUMERIC_FEATURES = [
    "fund_per_household",
    "fund_growth_yoy",
    "household_growth_yoy",
    "district_fund_ratio",
    "fund_zscore",
    "rolling_3yr_fund_mean",
    "rolling_3yr_fund_std",
    "fund_per_capita",
    "neighbor_deviation",
    "fund_growth_ratio",
    "rainfall_adjusted_demand",
    "sudden_jump",
]

BOOLEAN_FEATURES = [
    "election_year_flag",
    "zero_workforce_flag",
]

FEATURE_COLUMNS = NUMERIC_FEATURES + BOOLEAN_FEATURES

MODEL_VERSION = "0.1.0"
RANDOM_SEED = 42

ENSEMBLE_WEIGHTS = {
    "isolation_forest": 0.4,
    "lof": 0.3,
    "autoencoder": 0.3,
}

SCORE_BANDS = [
    (0, 30, "Low"),
    (31, 60, "Moderate"),
    (61, 80, "High"),
    (81, 100, "Critical"),
]
