import matplotlib.pyplot as plt

from ml.features import create_features
from ml.ingest import load_raw
from ml.preprocess import preprocess

df = create_features(preprocess(load_raw("MGNREGA")))
print(df[[
    "fund_per_household",
    "fund_growth_yoy",
    "household_growth_yoy",
    "district_fund_ratio",
    "fund_zscore"
]].describe())

# Debug prints
print("\nHEAD:\n", df.head())
print("\nINFO:\n")
df.info()
print("\nSTATS:\n", df.describe())

# 1. Year-wise trend
df.groupby("year")["funds"].mean().plot()
plt.title("Average Funds per Year")
plt.show()

# 2. Distribution
plt.hist(df["funds"], bins=30)
plt.title("Fund Distribution")
plt.show()

# 3. Funds vs households
plt.scatter(df["households_worked"], df["funds"])
plt.xlabel("Households Worked")
plt.ylabel("Funds")
plt.title("Funds vs Households")
plt.show()

#  NEW: Feature check (important)
plt.hist(df["fund_per_household"], bins=30)
plt.title("Fund per Household Distribution")
plt.show()