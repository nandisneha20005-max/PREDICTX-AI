"""Phase 4 training: leakage-free 5-fold CV tuning, OOF threshold, and model selection.

Run from the project root:
    python -m ml.training.train_models
"""
import json
import platform
from datetime import datetime, timezone

import imblearn
import joblib
import numpy as np
import pandas as pd
import sklearn
import xgboost as xgb
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import GridSearchCV, StratifiedKFold, cross_val_predict

from ml.preprocessing import config as pre_config
from ml.training import config
from ml.training.pipeline_utils import build_training_pipeline


def compute_metrics(y_true: np.ndarray, y_prob: np.ndarray, threshold: float) -> dict:
    """Compute binary classification metrics at a given probability threshold."""
    y_pred = (y_prob >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, y_pred, labels=[0, 1]).ravel()
    return {
        "threshold": round(float(threshold), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "pr_auc": round(float(average_precision_score(y_true, y_prob)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "confusion_matrix": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
        "false_negatives": int(fn),
    }


def find_oof_threshold(y_true: np.ndarray, oof_prob: np.ndarray) -> float:
    """Find probability threshold maximizing F1 on training-only OOF predictions."""
    best_thresh, best_f1 = 0.5, -1.0
    for t in np.arange(0.05, 0.96, 0.01):
        score = f1_score(y_true, (oof_prob >= t).astype(int), zero_division=0)
        if score > best_f1:
            best_f1 = score
            best_thresh = float(t)
    return round(best_thresh, 2)


def main() -> None:
    config.EVALUATION_DIR.mkdir(parents=True, exist_ok=True)
    config.SAVED_MODELS_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Load TRAIN data only (test_raw.csv is never touched here)
    train_df = pd.read_csv(config.TRAIN_RAW, index_col="row_id")
    X_train = train_df[pre_config.FEATURES].copy()
    y_train = train_df[pre_config.TARGET].copy()

    n_neg = int((y_train == 0).sum())
    n_pos = int((y_train == 1).sum())
    scale_pos_weight = n_neg / n_pos
    print(f"Loaded train_raw: {X_train.shape[0]} rows x {X_train.shape[1]} features "
          f"(pos={n_pos}, neg={n_neg}, spw={scale_pos_weight:.4f})")

    cv = StratifiedKFold(n_splits=config.N_SPLITS, shuffle=True, random_state=config.RANDOM_STATE)
    scoring = {
        "pr_auc": "average_precision",
        "roc_auc": "roc_auc",
        "f1": "f1",
        "precision": "precision",
        "recall": "recall",
    }

    cv_rows = []
    best_candidates = []

    # 2. Leakage-free 5-fold CV for each (model_name, strategy)
    for model_name in config.MODEL_NAMES:
        for strategy in config.STRATEGIES:
            pipe = build_training_pipeline(model_name, strategy, scale_pos_weight)
            gs = GridSearchCV(
                estimator=pipe,
                param_grid=config.PARAM_GRIDS[model_name],
                scoring=scoring,
                refit="pr_auc",
                cv=cv,
                n_jobs=-1,
                return_train_score=False,
            )
            gs.fit(X_train, y_train)
            idx = gs.best_index_
            res = gs.cv_results_

            row = {
                "model_name": model_name,
                "strategy": strategy,
                "best_params": json.dumps(gs.best_params_),
                "cv_pr_auc_mean": round(float(res["mean_test_pr_auc"][idx]), 4),
                "cv_pr_auc_std": round(float(res["std_test_pr_auc"][idx]), 4),
                "cv_roc_auc_mean": round(float(res["mean_test_roc_auc"][idx]), 4),
                "cv_f1_mean": round(float(res["mean_test_f1"][idx]), 4),
                "cv_precision_mean": round(float(res["mean_test_precision"][idx]), 4),
                "cv_recall_mean": round(float(res["mean_test_recall"][idx]), 4),
            }
            cv_rows.append(row)
            best_candidates.append((row, gs.best_estimator_))
            print(f"  [{model_name} | {strategy}] CV PR-AUC={row['cv_pr_auc_mean']:.4f} "
                  f"(+/-{row['cv_pr_auc_std']:.4f}) | Recall={row['cv_recall_mean']:.4f} "
                  f"| F1={row['cv_f1_mean']:.4f}")

    # 3. Save CV comparison for all candidate models
    cv_df = pd.DataFrame(cv_rows).sort_values(
        by=["cv_pr_auc_mean", "cv_recall_mean", "cv_pr_auc_std"],
        ascending=[False, False, True],
    ).reset_index(drop=True)
    cv_df.to_csv(config.CV_COMPARISON_CSV, index=False)

    # 4. Select final model strictly from CV results
    winner_row = cv_df.iloc[0].to_dict()
    winner_est = next(
        est for r, est in best_candidates
        if r["model_name"] == winner_row["model_name"] and r["strategy"] == winner_row["strategy"]
    )
    print(f"\nSelected by CV: {winner_row['model_name']} ({winner_row['strategy']}) "
          f"with CV PR-AUC={winner_row['cv_pr_auc_mean']:.4f}")

    # 5. Training-only OOF predictions for threshold tuning (baseline 0.5 + OOF-tuned)
    oof_probs = cross_val_predict(
        winner_est, X_train, y_train, cv=cv, method="predict_proba", n_jobs=-1
    )[:, 1]
    oof_threshold = find_oof_threshold(y_train.to_numpy(), oof_probs)
    oof_baseline = compute_metrics(y_train.to_numpy(), oof_probs, 0.5)
    oof_tuned = compute_metrics(y_train.to_numpy(), oof_probs, oof_threshold)
    print(f"OOF threshold={oof_threshold:.2f} | OOF F1@0.5={oof_baseline['f1']:.4f} "
          f"| OOF F1@{oof_threshold:.2f}={oof_tuned['f1']:.4f}")

    # 6. Refit selected pipeline on complete training dataset and save
    winner_est.fit(X_train, y_train)
    joblib.dump(winner_est, config.BEST_MODEL_PATH)

    pre_meta = json.loads(config.PREPROCESSING_METADATA.read_text(encoding="utf-8"))
    metadata = {
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        "selected_model": winner_row["model_name"],
        "imbalance_strategy": winner_row["strategy"],
        "best_params": json.loads(winner_row["best_params"]),
        "selection_criterion": "Highest 5-fold Stratified CV PR-AUC (average_precision) on train_raw.csv",
        "cv_results_winner": winner_row,
        "oof_evaluation": {
            "baseline_0_5": oof_baseline,
            "oof_tuned": oof_tuned,
        },
        "oof_threshold": oof_threshold,
        "features": pre_config.FEATURES,
        "target": pre_config.TARGET,
        "random_state": config.RANDOM_STATE,
        "raw_csv_sha256": pre_meta.get("raw_csv_sha256"),
        "versions": {
            "python": platform.python_version(),
            "pandas": pd.__version__,
            "numpy": np.__version__,
            "scikit-learn": sklearn.__version__,
            "imbalanced-learn": imblearn.__version__,
            "xgboost": xgb.__version__,
            "joblib": joblib.__version__,
        },
        "feature_importance_disclaimer": (
            "Feature importance reflects predictive association in the dataset only "
            "and does not prove physical root causes."
        ),
    }
    config.MODEL_METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    print(f"Saved model -> {config.BEST_MODEL_PATH}")
    print(f"Saved metadata -> {config.MODEL_METADATA_PATH}")


if __name__ == "__main__":
    main()
