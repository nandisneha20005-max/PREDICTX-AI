"""Phase 3 orchestrator. Run from the project root:

    python -m ml.preprocessing.run_preprocessing

Reads the raw CSV (never modifies it), splits, fits the preprocessor on TRAIN only,
builds class weights and a SMOTENC-resampled TRAIN set, and saves all artifacts.
"""
import hashlib
import json
import platform
import sys

import imblearn
import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.model_selection import train_test_split

from . import config, inconsistent_records as ir
from .pipeline import apply_smotenc, build_preprocessor, compute_class_weights


def sha256(path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def save_json(obj, path):
    path.write_text(json.dumps(obj, indent=2), encoding="utf-8")


def main() -> None:
    config.PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    config.ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Load (read-only) + integrity hash
    raw_hash = sha256(config.RAW_CSV)
    df = pd.read_csv(config.RAW_CSV)
    needed = [config.TARGET, *config.ID_COLUMNS, *config.LEAKAGE_COLUMNS, *config.FEATURES]
    missing_cols = [c for c in needed if c not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing expected columns: {missing_cols}")
    print(f"Loaded {df.shape[0]} rows x {df.shape[1]} cols | sha256={raw_hash[:12]}...")

    # 2. Investigate inconsistent records (flags only; labels untouched)
    flag = ir.flag_inconsistencies(df)
    summary = ir.summarize(df, flag)
    print("Inconsistent records:", summary["counts_by_flag"])

    # 3. Feature selection (drops IDs and leakage flags)
    X = df[config.FEATURES].copy()
    y = df[config.TARGET].copy()

    # 4. Stratified split on the target
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=config.TEST_SIZE, stratify=y, random_state=config.RANDOM_STATE
    )
    split = pd.Series("train", index=df.index, name="split")
    split.loc[X_test.index] = "test"
    summary["split_counts_by_flag"] = {
        k: {s: int(n) for s, n in v.items()}
        for k, v in pd.crosstab(flag, split).T.to_dict().items()
    }
    save_json(summary, config.INCONSISTENT_SUMMARY)
    ir.build_audit(df, flag, split).to_csv(config.INCONSISTENT_AUDIT, index=False)

    # 5. Raw (unscaled) splits, so later CV can re-fit the pipeline per fold
    X_train.assign(**{config.TARGET: y_train}).to_csv(config.TRAIN_RAW, index_label="row_id")
    X_test.assign(**{config.TARGET: y_test}).to_csv(config.TEST_RAW, index_label="row_id")

    # 6. Fit preprocessor on TRAIN only; transform train and test
    pre = build_preprocessor()
    X_train_t = pre.fit_transform(X_train)
    X_test_t = pre.transform(X_test)
    X_train_t.to_csv(config.X_TRAIN, index_label="row_id")
    X_test_t.to_csv(config.X_TEST, index_label="row_id")
    y_train.to_csv(config.Y_TRAIN, index_label="row_id")
    y_test.to_csv(config.Y_TEST, index_label="row_id")

    # 7. Imbalance handling: class weights + SMOTENC (TRAIN only)
    weights = compute_class_weights(y_train)
    save_json(weights, config.CLASS_WEIGHTS)
    X_res, y_res = apply_smotenc(X_train_t, y_train)
    X_res.to_csv(config.X_TRAIN_SMOTE, index=False)
    y_res.to_csv(config.Y_TRAIN_SMOTE, index=False)

    # 8. Artifacts
    joblib.dump(pre, config.PREPROCESSOR)
    save_json(list(X_train_t.columns), config.FEATURE_NAMES)
    assert sha256(config.RAW_CSV) == raw_hash, "Original CSV changed!"
    save_json({
        "random_state": config.RANDOM_STATE,
        "test_size": config.TEST_SIZE,
        "raw_csv_sha256": raw_hash,
        "versions": {
            "python": platform.python_version(), "pandas": pd.__version__,
            "numpy": np.__version__, "scikit-learn": sklearn.__version__,
            "imbalanced-learn": imblearn.__version__, "joblib": joblib.__version__,
        },
        "selected_features_raw": config.FEATURES,
        "excluded_columns": config.ID_COLUMNS + config.LEAKAGE_COLUMNS,
        "output_feature_names": list(X_train_t.columns),
        "type_encoding": {t: i for i, t in enumerate(config.TYPE_ORDER)},
        "rows": {"total": len(df), "train": len(X_train), "test": len(X_test),
                 "train_smote": len(X_res)},
        "class_counts": {
            "full": {str(k): int(v) for k, v in y.value_counts().sort_index().items()},
            "train": {str(k): int(v) for k, v in y_train.value_counts().sort_index().items()},
            "test": {str(k): int(v) for k, v in y_test.value_counts().sort_index().items()},
            "train_smote": {str(k): int(v) for k, v in y_res.value_counts().sort_index().items()},
        },
        "smote": {"method": "SMOTENC", "sampling_strategy": config.SMOTE_SAMPLING_STRATEGY,
                  "k_neighbors": config.SMOTE_K_NEIGHBORS, "applied_to": "train only"},
        "inconsistent_records_strategy": "keep all rows with original labels; audit table saved",
    }, config.METADATA)

    print(f"Train {X_train_t.shape} | Test {X_test_t.shape} | Train+SMOTE {X_res.shape}")
    print("Class counts train/test/smote:",
          y_train.value_counts().to_dict(), y_test.value_counts().to_dict(),
          y_res.value_counts().to_dict())
    print("Done. Artifacts in", config.ARTIFACTS_DIR, "| datasets in", config.PROCESSED_DIR)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:  # fail loudly with non-zero exit code
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
