

import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns

# Load dataset
df = pd.read_csv("ml/data/ai4i2020.csv")

# TASK 1: Dataset Overview
print("\n=== FIRST FIVE ROWS ===")
print(df.head())

print("\n=== DATASET SHAPE ===")
print(df.shape)

print("\n=== COLUMN NAMES ===")
print(df.columns.tolist())

print("\n=== DATA TYPES ===")
print(df.dtypes)

num_cols = df.select_dtypes(include="number").columns.tolist()
cat_cols = df.select_dtypes(exclude="number").columns.tolist()

print("\nNumerical columns:", num_cols)
print("Categorical columns:", cat_cols)

print("\n=== DATASET INFORMATION ===")
df.info()

# TASK 2: Statistical Summary
print("\n=== STATISTICAL SUMMARY ===")
stats = df[num_cols].describe().T
stats = stats.rename(columns={"50%": "median (50%)"})
print(stats.round(2).to_string())

# TASK 3: Machine Failure Distribution
print("\n=== TARGET: Machine failure ===")

counts = df["Machine failure"].value_counts().sort_index()
pcts = df["Machine failure"].value_counts(normalize=True).sort_index() * 100

print(f"Normal (0): {counts[0]} ({pcts[0]:.2f}%)")
print(f"Failure (1): {counts[1]} ({pcts[1]:.2f}%)")
print(f"Imbalance ratio: {counts[0] / counts[1]:.1f}:1")

plt.figure(figsize=(6, 4))
sns.countplot(x="Machine failure", data=df)
plt.title("Machine Failure Distribution")
plt.xlabel("Machine Failure (0 = Normal, 1 = Failure)")
plt.ylabel("Number of Machines")
plt.tight_layout()
plt.savefig("ml/target_distribution.png", dpi=150)

# TASK 4: Numerical Feature Distributions
features = [
    "Air temperature [K]",
    "Process temperature [K]",
    "Rotational speed [rpm]",
    "Torque [Nm]",
    "Tool wear [min]"
]

fig, axes = plt.subplots(2, 3, figsize=(15, 8))
axes = axes.flatten()

for ax, col in zip(axes, features):
    sns.histplot(
        df[col],
        bins=30,
        kde=True,
        color="#3A7CA5",
        ax=ax
    )
    ax.set_title(f"Distribution of {col}")
    ax.set_xlabel(col)
    ax.set_ylabel("Frequency")

axes[-1].axis("off")

fig.suptitle("Numerical Feature Distributions", fontsize=16)
fig.tight_layout()
fig.savefig("ml/numerical_distributions.png", dpi=150)

print("\n=== EDA TASKS 1–4 COMPLETED ===")

# TASK 5: Correlation Heatmap
corr = df[features].corr(method="pearson")

print("\n=== PEARSON CORRELATION MATRIX ===")
print(corr.round(2).to_string())

fig3, ax3 = plt.subplots(figsize=(8, 6))

sns.heatmap(
    corr,
    annot=True,
    fmt=".2f",
    cmap="coolwarm",
    vmin=-1,
    vmax=1,
    center=0,
    square=True,
    linewidths=0.5,
    cbar_kws={"label": "Pearson correlation"},
    ax=ax3
)

ax3.set_title("Correlation Heatmap of Sensor Features")
plt.xticks(rotation=45, ha="right")

fig3.tight_layout()
fig3.savefig("ml/correlation_heatmap.png", dpi=150)

# TASK 6: Outlier Investigation using IQR
print("\n=== IQR OUTLIER ANALYSIS ===")

rows = []

for col in features:
    q1, q3 = df[col].quantile([0.25, 0.75])
    iqr = q3 - q1
    low = q1 - 1.5 * iqr
    high = q3 + 1.5 * iqr

    n_out = int(((df[col] < low) | (df[col] > high)).sum())

    rows.append([col, q1, q3, iqr, low, high, n_out])

outlier_df = pd.DataFrame(
    rows,
    columns=[
        "Feature", "Q1", "Q3", "IQR",
        "Lower bound", "Upper bound", "Outliers"
    ]
)

print(outlier_df.round(2).to_string(index=False))

fig4, axes4 = plt.subplots(2, 3, figsize=(15, 8))
axes4 = axes4.flatten()

for ax, col in zip(axes4, features):
    sns.boxplot(y=df[col], color="#3A7CA5", ax=ax)
    ax.set_title(f"Boxplot of {col}")
    ax.set_ylabel(col)

axes4[-1].axis("off")

fig4.suptitle("Outlier Analysis (IQR Method)", fontsize=16)
fig4.tight_layout()
fig4.savefig("ml/outlier_analysis.png", dpi=150)

# TASK 7: Data Quality Checks
print("\n=== DATA QUALITY CHECKS ===")

# 1. Missing Values
missing = df.isnull().sum()

print("\nMissing values per column:")
print(missing.to_string())

# 2. Duplicate Records and IDs
dup_rows = int(df.duplicated().sum())
duplicate_udi = int(df["UDI"].duplicated().sum())
duplicate_product_ids = int(df["Product ID"].duplicated().sum())

# 3. Invalid / Unexpected Values
fail_cols = ["TWF", "HDF", "PWF", "OSF", "RNF"]

issues = {
    "Type not in {L, M, H}": int(
        (~df["Type"].isin(["L", "M", "H"])).sum()
    ),

    "Binary columns not in {0, 1}": int(
        (~df[["Machine failure"] + fail_cols]
         .isin([0, 1]).all(axis=1)).sum()
    ),

    "Negative values in sensor features": int(
        (df[features] < 0).any(axis=1).sum()
    ),

    "Rotational speed <= 0": int(
        (df["Rotational speed [rpm]"] <= 0).sum()
    ),

    "Process temp <= Air temp": int(
        (df["Process temperature [K]"]
         <= df["Air temperature [K]"]).sum()
    ),

    "Product ID prefix != Type": int(
        (df["Product ID"].str[0] != df["Type"]).sum()
    ),

    "Machine failure=1 but no failure mode": int(
        ((df["Machine failure"] == 1)
         & (df[fail_cols].sum(axis=1) == 0)).sum()
    ),

    "Machine failure=0 but a failure mode set": int(
        ((df["Machine failure"] == 0)
         & (df[fail_cols].sum(axis=1) > 0)).sum()
    )
}

# 4. Data Quality Summary
print("\n=== DATA QUALITY SUMMARY ===")

print(f"Total missing values : {int(missing.sum())}")
print(f"Duplicate rows       : {dup_rows}")
print(f"Duplicate UDI entries: {duplicate_udi}")
print(f"Duplicate Product IDs: {duplicate_product_ids}")

for name, n in issues.items():
    print(f"{name:<45}: {n}")

# Display all figures at the end
plt.show()

print("\n=== EDA TASKS 1–7 COMPLETED ===")
