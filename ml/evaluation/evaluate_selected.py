"""Phase 4 final evaluation: single untouched test-set pass for the CV-selected model.

Run from the project root:
    python -m ml.evaluation.evaluate_selected
"""
import json

import joblib
import pandas as pd

from ml.preprocessing import config as pre_config
from ml.training import config
from ml.training.train_models import compute_metrics


def extract_feature_importances(pipeline) -> dict | None:
    """Return predictive feature importances or absolute coefficients (not causal)."""
    clf = pipeline.named_steps["clf"]
    names = pre_config.FEATURES
    if hasattr(clf, "feature_importances_"):
        vals = clf.feature_importances_
    elif hasattr(clf, "coef_"):
        vals = abs(clf.coef_[0])
    else:
        return None
    pairs = sorted(zip(names, vals), key=lambda x: float(x[1]), reverse=True)
    return {k: round(float(v), 4) for k, v in pairs}


def main() -> None:
    model = joblib.load(config.BEST_MODEL_PATH)
    metadata = json.loads(config.MODEL_METADATA_PATH.read_text(encoding="utf-8"))

    # Load untouched test set ONCE
    test_df = pd.read_csv(config.TEST_RAW, index_col="row_id")
    X_test = test_df[pre_config.FEATURES].copy()
    y_test = test_df[pre_config.TARGET].to_numpy()

    y_prob = model.predict_proba(X_test)[:, 1]
    oof_thresh = float(metadata["oof_threshold"])

    baseline_0_5 = compute_metrics(y_test, y_prob, 0.5)
    oof_tuned = compute_metrics(y_test, y_prob, oof_thresh)
    importances = extract_feature_importances(model)

    report = {
        "selected_model": metadata["selected_model"],
        "imbalance_strategy": metadata["imbalance_strategy"],
        "best_params": metadata["best_params"],
        "test_rows": int(len(test_df)),
        "test_positives": int(y_test.sum()),
        "test_metrics_baseline_0_5": baseline_0_5,
        "test_metrics_oof_threshold": oof_tuned,
        "feature_importances_predictive_only": importances,
        "feature_importance_disclaimer": metadata["feature_importance_disclaimer"],
    }
    config.EVALUATION_REPORT_JSON.write_text(json.dumps(report, indent=2), encoding="utf-8")

    metadata["test_evaluation"] = {
        "baseline_0_5": baseline_0_5,
        "oof_threshold": oof_tuned,
    }
    metadata["feature_importances_predictive_only"] = importances
    config.MODEL_METADATA_PATH.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    print(f"Test evaluation ({metadata['selected_model']} | {metadata['imbalance_strategy']}):")
    print(f"  @0.50 -> PR-AUC={baseline_0_5['pr_auc']:.4f} | ROC-AUC={baseline_0_5['roc_auc']:.4f} "
          f"| P={baseline_0_5['precision']:.4f} | R={baseline_0_5['recall']:.4f} "
          f"| F1={baseline_0_5['f1']:.4f} | FN={baseline_0_5['false_negatives']}")
    print(f"  @{oof_thresh:.2f} -> PR-AUC={oof_tuned['pr_auc']:.4f} | ROC-AUC={oof_tuned['roc_auc']:.4f} "
          f"| P={oof_tuned['precision']:.4f} | R={oof_tuned['recall']:.4f} "
          f"| F1={oof_tuned['f1']:.4f} | FN={oof_tuned['false_negatives']}")
    print(f"Saved report -> {config.EVALUATION_REPORT_JSON}")


if __name__ == "__main__":
    main()
