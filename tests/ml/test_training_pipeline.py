"""Verification tests for Phase 4 ML training, SMOTENC index, artifacts, and inference."""
import json

import joblib
import pandas as pd

from ml.preprocessing import config as pre_config
from ml.preprocessing.pipeline import build_preprocessor
from ml.training import config
from ml.training.pipeline_utils import build_training_pipeline, get_categorical_feature_index


def test_smotenc_categorical_index_matches_preprocessor():
    train_df = pd.read_csv(config.TRAIN_RAW, index_col="row_id").head(200)
    X_sample = train_df[pre_config.FEATURES]
    pre = build_preprocessor()
    X_t = pre.fit_transform(X_sample)
    cat_idx = get_categorical_feature_index()
    assert cat_idx == 5
    assert list(X_t.columns).index(pre_config.CATEGORICAL_FEATURE) == cat_idx
    assert set(X_t[pre_config.CATEGORICAL_FEATURE].unique()) <= {0.0, 1.0, 2.0}


def test_smotenc_pipeline_preserves_type_codes():
    train_df = pd.read_csv(config.TRAIN_RAW, index_col="row_id")
    X_sub = train_df[pre_config.FEATURES].iloc[:500]
    y_sub = train_df[pre_config.TARGET].iloc[:500]
    pipe = build_training_pipeline("decision_tree", "smotenc", scale_pos_weight=1.0)
    X_prep = pipe.named_steps["prep"].fit_transform(X_sub)
    X_res, y_res = pipe.named_steps["smote"].fit_resample(X_prep, y_sub)
    assert set(X_res[pre_config.CATEGORICAL_FEATURE].unique()) <= {0.0, 1.0, 2.0}
    assert int((y_res == 0).sum()) == int((y_res == 1).sum())


def test_saved_artifacts_exist_and_metadata_is_complete():
    assert config.CV_COMPARISON_CSV.exists() and config.CV_COMPARISON_CSV.stat().st_size > 0
    assert config.EVALUATION_REPORT_JSON.exists() and config.EVALUATION_REPORT_JSON.stat().st_size > 0
    assert config.BEST_MODEL_PATH.exists() and config.BEST_MODEL_PATH.stat().st_size > 0
    assert config.MODEL_METADATA_PATH.exists() and config.MODEL_METADATA_PATH.stat().st_size > 0

    cv_df = pd.read_csv(config.CV_COMPARISON_CSV)
    assert len(cv_df) == 8

    meta = json.loads(config.MODEL_METADATA_PATH.read_text(encoding="utf-8"))
    pre_meta = json.loads(config.PREPROCESSING_METADATA.read_text(encoding="utf-8"))
    assert meta["raw_csv_sha256"] == pre_meta["raw_csv_sha256"]
    assert "test_evaluation" in meta
    assert "baseline_0_5" in meta["test_evaluation"]
    assert "oof_threshold" in meta["test_evaluation"]
    assert "does not prove physical root causes" in meta["feature_importance_disclaimer"]


def test_saved_model_loads_and_predicts_with_six_features():
    model = joblib.load(config.BEST_MODEL_PATH)
    sample = pd.DataFrame([
        {
            "Air temperature [K]": 298.1,
            "Process temperature [K]": 308.6,
            "Rotational speed [rpm]": 1551,
            "Torque [Nm]": 42.8,
            "Tool wear [min]": 0,
            "Type": "M",
        },
        {
            "Air temperature [K]": 303.5,
            "Process temperature [K]": 312.0,
            "Rotational speed [rpm]": 1300,
            "Torque [Nm]": 65.0,
            "Tool wear [min]": 220,
            "Type": "L",
        },
    ])[pre_config.FEATURES]

    preds = model.predict(sample)
    probs = model.predict_proba(sample)[:, 1]
    assert len(preds) == 2
    assert set(preds.tolist()) <= {0, 1}
    assert ((probs >= 0.0) & (probs <= 1.0)).all()
