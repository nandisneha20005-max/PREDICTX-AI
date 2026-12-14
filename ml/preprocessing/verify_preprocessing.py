"""Phase 3 verification. Run from the project root AFTER run_preprocessing:

    python -m ml.preprocessing.verify_preprocessing

Exits with code 1 if any check fails.
"""
import hashlib
import json
import sys

import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

from . import config
from . import inconsistent_records as ir

results = []


def check(name: str, ok: bool, detail: str = "") -> None:
    results.append(bool(ok))
    print(f"[{'PASS' if ok else 'FAIL'}] {name}" + (f" -> {detail}" if detail else ""))


def read(path, **kw):
    return pd.read_csv(path, **kw)


def main() -> int:
    meta = json.loads(config.METADATA.read_text())
    raw = read(config.RAW_CSV)

    # --- 8. Saved artifacts exist, non-empty, loadable -------------------------------
    files = [config.TRAIN_RAW, config.TEST_RAW, config.X_TRAIN, config.X_TEST, config.Y_TRAIN,
             config.Y_TEST, config.X_TRAIN_SMOTE, config.Y_TRAIN_SMOTE, config.PREPROCESSOR,
             config.FEATURE_NAMES, config.CLASS_WEIGHTS, config.METADATA,
             config.INCONSISTENT_AUDIT, config.INCONSISTENT_SUMMARY]
    absent = [f.name for f in files if not f.exists() or f.stat().st_size == 0]
    check("Saved artifacts exist and are non-empty", not absent, f"{len(files)} files" if not absent else f"missing {absent}")

    # --- Original CSV untouched -------------------------------------------------------
    h = hashlib.sha256(config.RAW_CSV.read_bytes()).hexdigest()
    check("Original CSV unchanged (sha256 matches run-time hash)", h == meta["raw_csv_sha256"], h[:12] + "...")

    X_tr = read(config.X_TRAIN, index_col="row_id")
    X_te = read(config.X_TEST, index_col="row_id")
    y_tr = read(config.Y_TRAIN, index_col="row_id")[config.TARGET]
    y_te = read(config.Y_TEST, index_col="row_id")[config.TARGET]
    X_sm = read(config.X_TRAIN_SMOTE)
    y_sm = read(config.Y_TRAIN_SMOTE)[config.TARGET]
    tr_raw = read(config.TRAIN_RAW, index_col="row_id")
    te_raw = read(config.TEST_RAW, index_col="row_id")

    # --- 1. Feature columns -------------------------------------------------------------
    expected = config.NUMERIC_FEATURES + [config.CATEGORICAL_FEATURE]
    names = json.loads(config.FEATURE_NAMES.read_text())
    check("Feature columns == 5 sensors + Type (all matrices + saved names)",
          list(X_tr.columns) == list(X_te.columns) == list(X_sm.columns) == names == expected, str(names))
    banned = set(config.ID_COLUMNS + config.LEAKAGE_COLUMNS + [config.TARGET])
    check("No ID / failure-mode / target columns in any feature matrix",
          not (banned & (set(X_tr.columns) | set(X_te.columns) | set(X_sm.columns)
                         | set(tr_raw.columns) - {config.TARGET} | set(te_raw.columns) - {config.TARGET})))

    # --- 2. Target distribution -----------------------------------------------------------
    full_rate = raw[config.TARGET].mean()
    r_tr, r_te = y_tr.mean(), y_te.mean()
    check("Train/test sizes are 8000/2000", (len(X_tr), len(X_te)) == (8000, 2000), f"{len(X_tr)}/{len(X_te)}")
    check("Stratified: failure rate matches full data within 0.1 pp",
          abs(r_tr - full_rate) < 0.001 and abs(r_te - full_rate) < 0.001,
          f"full={full_rate:.4%} train={r_tr:.4%} test={r_te:.4%}")
    check("Class counts add up to full data",
          int(y_tr.sum() + y_te.sum()) == int(raw[config.TARGET].sum()),
          f"train 1s={int(y_tr.sum())}, test 1s={int(y_te.sum())}, full 1s={int(raw[config.TARGET].sum())}")
    check("SMOTE train set is balanced 1:1",
          (y_sm == 0).sum() == (y_sm == 1).sum(), str(y_sm.value_counts().to_dict()))
    check("Test labels unaffected by resampling (test set = original split)",
          meta["class_counts"]["test"] == {str(k): int(v) for k, v in y_te.value_counts().sort_index().items()})

    # --- 3. Leakage prevention --------------------------------------------------------------
    check("Train/test row indices are disjoint and cover all rows",
          set(X_tr.index).isdisjoint(X_te.index) and len(set(X_tr.index) | set(X_te.index)) == len(raw))
    pre = joblib.load(config.PREPROCESSOR)
    scaler = pre.named_transformers_["num"].named_steps["scale"]
    train_mean = tr_raw[config.NUMERIC_FEATURES].mean().to_numpy()
    full_mean = raw[config.NUMERIC_FEATURES].mean().to_numpy()
    check("Scaler was fitted on TRAIN only (mean_ == train mean, != full-data mean)",
          np.allclose(scaler.mean_, train_mean, rtol=0, atol=1e-9)
          and not np.allclose(scaler.mean_, full_mean, rtol=0, atol=1e-12))
    check("Train numeric features ~ mean 0 / std 1",
          np.allclose(X_tr[config.NUMERIC_FEATURES].mean(), 0, atol=1e-9)
          and np.allclose(X_tr[config.NUMERIC_FEATURES].std(ddof=0), 1, atol=1e-9))
    check("Test numeric means are NOT exactly 0 (test not used to fit scaler)",
          not np.allclose(X_te[config.NUMERIC_FEATURES].mean(), 0, atol=1e-9),
          str(X_te[config.NUMERIC_FEATURES].mean().round(3).to_dict()))
    check("Preprocessor input columns == selected raw features",
          list(pre.feature_names_in_) == config.FEATURES)
    n = len(X_tr)
    check("SMOTE set = original TRAIN rows first, then synthetic rows only",
          np.allclose(X_sm.iloc[:n].to_numpy(), X_tr.to_numpy()) and
          (y_sm.iloc[:n].to_numpy() == y_tr.to_numpy()).all() and (y_sm.iloc[n:] == 1).all(),
          f"{n} original + {len(X_sm) - n} synthetic (all class 1)")
    test_rows = {tuple(np.round(r, 9)) for r in X_te.to_numpy()}
    sm_rows = {tuple(np.round(r, 9)) for r in X_sm.to_numpy()}
    check("No test row appears in the SMOTE training set", test_rows.isdisjoint(sm_rows))
    check("Saved preprocessor reproduces X_test from raw test data",
          np.allclose(pre.transform(te_raw[config.FEATURES]).to_numpy(), X_te.to_numpy()))
    for nm, m in (("X_train", X_tr), ("X_test", X_te), ("X_train_smote", X_sm)):
        check(f"Type codes valid in {nm} (subset of 0/1/2)", set(m["Type"].unique()) <= {0.0, 1.0, 2.0})

    # --- Reproducibility ----------------------------------------------------------------------
    a, b, _, _ = train_test_split(raw[config.FEATURES], raw[config.TARGET], test_size=config.TEST_SIZE,
                                  stratify=raw[config.TARGET], random_state=config.RANDOM_STATE)
    check("Split is reproducible with random_state=42", set(a.index) == set(X_tr.index))

    # --- 4. Missing values ---------------------------------------------------------------------
    nan_counts = {p.name: int(read(p).isnull().sum().sum()) for p in
                  [config.TRAIN_RAW, config.TEST_RAW, config.X_TRAIN, config.X_TEST, config.Y_TRAIN,
                   config.Y_TEST, config.X_TRAIN_SMOTE, config.Y_TRAIN_SMOTE]}
    check("No missing values in any saved dataset", sum(nan_counts.values()) == 0, str(sum(nan_counts.values())) + " NaNs")

    # --- 5. Inconsistent records: kept, labels unchanged ------------------------------------------
    audit = read(config.INCONSISTENT_AUDIT)
    flag = ir.flag_inconsistencies(raw)
    check("27 inconsistent records documented (9 + 18)",
          len(audit) == 27 and (audit.data_quality_flag == ir.FAILURE_NO_MODE).sum() == 9
          and (audit.data_quality_flag == ir.MODE_NO_FAILURE).sum() == 18)
    check("Inconsistent records keep ORIGINAL labels",
          (raw.loc[audit.row_id, config.TARGET].to_numpy() == audit[config.TARGET].to_numpy()).all())
    kept = set(audit.row_id) <= (set(X_tr.index) | set(X_te.index))
    check("All 27 inconsistent records are retained in train/test", kept,
          f"train={int(audit.row_id.isin(X_tr.index).sum())}, test={int(audit.row_id.isin(X_te.index).sum())}")
    check("Labels in y_train/y_test equal the raw labels (no relabelling)",
          (raw.loc[y_tr.index, config.TARGET] == y_tr).all() and (raw.loc[y_te.index, config.TARGET] == y_te).all())

    print(f"\n{sum(results)}/{len(results)} checks passed")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
