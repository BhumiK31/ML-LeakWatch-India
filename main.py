import pandas as pd

from ml.config import MGNREGA_RAW

df = pd.read_csv(MGNREGA_RAW)

print(df.head())
print(df.columns)
df.info()
