"""Detect, investigate and document label inconsistencies (no deletion, no relabelling).

Inconsistency definitions (use the failure-mode flags, which are NOT model features):
  * failure_without_mode : Machine failure == 1 and TWF+HDF+PWF+OSF+RNF == 0
  * mode_without_failure : Machine failure == 0 and TWF+HDF+PWF+OSF+RNF  > 0

Handling strategy (see PREPROCESSING_Report.md): KEEP all rows with their ORIGINAL
labels, record them in an audit table with their split assignment, and never use the
flag as a model feature. The audit table enables a sensitivity experiment later.
"""
import pandas as pd

from . import config

CONSISTENT = "consistent"
FAILURE_NO_MODE = "failure_without_mode"
MODE_NO_FAILURE = "mode_without_failure"


def flag_inconsistencies(df: pd.DataFrame) -> pd.Series:
    """Return a category label per row (index-aligned with df)."""
    any_mode = df[config.LEAKAGE_COLUMNS].sum(axis=1) > 0
    failure = df[config.TARGET] == 1
    flag = pd.Series(CONSISTENT, index=df.index, name="data_quality_flag")
    flag[failure & ~any_mode] = FAILURE_NO_MODE
    flag[~failure & any_mode] = MODE_NO_FAILURE
    return flag


def summarize(df: pd.DataFrame, flag: pd.Series) -> dict:
    """Data-derived facts about the inconsistent rows (counts + sensor comparison)."""
    bad = flag != CONSISTENT
    summary = {
        "total_rows": int(len(df)),
        "inconsistent_total": int(bad.sum()),
        "inconsistent_share_pct": round(100 * bad.mean(), 3),
        "counts_by_flag": {k: int(v) for k, v in flag.value_counts().items()},
        "mode_without_failure_by_flag": {
            c: int(df.loc[flag == MODE_NO_FAILURE, c].sum())
            for c in config.LEAKAGE_COLUMNS
        },
        "rnf_total": int(df["RNF"].sum()),
        "rnf_with_failure_1": int(((df["RNF"] == 1) & (df[config.TARGET] == 1)).sum()),
        "positives_total": int(df[config.TARGET].sum()),
        "type_counts_by_flag": {
            k: {t: int(n) for t, n in v.items()}
            for k, v in df[bad].groupby(flag[bad])[config.CATEGORICAL_FEATURE]
            .value_counts().unstack(fill_value=0).T.to_dict().items()
        },
    }
    # Sensor comparison: mean z-score of each flagged group vs the whole population.
    pop_mean = df[config.NUMERIC_FEATURES].mean()
    pop_std = df[config.NUMERIC_FEATURES].std()
    z = {}
    for name in (FAILURE_NO_MODE, MODE_NO_FAILURE):
        sub = df.loc[flag == name, config.NUMERIC_FEATURES]
        z[name] = ((sub.mean() - pop_mean) / pop_std).round(3).to_dict()
    summary["mean_sensor_zscore_vs_population"] = z
    return summary


def build_audit(df: pd.DataFrame, flag: pd.Series, split: pd.Series) -> pd.DataFrame:
    """Audit table: one row per inconsistent record, original labels untouched."""
    bad = flag != CONSISTENT
    audit = df.loc[bad, config.ID_COLUMNS + [config.CATEGORICAL_FEATURE]
                   + config.NUMERIC_FEATURES + [config.TARGET] + config.LEAKAGE_COLUMNS].copy()
    audit.insert(0, "row_id", audit.index)
    audit["data_quality_flag"] = flag[bad]
    audit["split"] = split[bad]
    return audit.reset_index(drop=True)
