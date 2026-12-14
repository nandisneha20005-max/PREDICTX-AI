"""Central configuration for Phase 4 model training and evaluation."""
from pathlib import Path
from ml.preprocessing import config as pre_config

ML_DIR = Path(__file__).resolve().parents[1]
TRAINING_DIR = ML_DIR / "training"
EVALUATION_DIR = ML_DIR / "evaluation"
SAVED_MODELS_DIR = ML_DIR / "saved_models"

# Inputs (Phase 3 outputs; read-only)
TRAIN_RAW = pre_config.TRAIN_RAW
TEST_RAW = pre_config.TEST_RAW
RAW_CSV = pre_config.RAW_CSV
PREPROCESSING_METADATA = pre_config.METADATA

# Reproducibility & CV
RANDOM_STATE = pre_config.RANDOM_STATE
N_SPLITS = 5
PRIMARY_METRIC = "pr_auc"
STRATEGIES = ("class_weight", "smotenc")
MODEL_NAMES = ("logistic_regression", "decision_tree", "random_forest", "xgboost")

# Hyperparameter grids (prefixed with clf__ for Pipeline)
PARAM_GRIDS = {
    "logistic_regression": {
        "clf__C": [0.01, 0.1, 1.0, 10.0],
    },
    "decision_tree": {
        "clf__max_depth": [3, 5, 8, 12, None],
        "clf__min_samples_leaf": [1, 5, 10],
    },
    "random_forest": {
        "clf__n_estimators": [100, 200],
        "clf__max_depth": [6, 10, 15, None],
        "clf__min_samples_leaf": [1, 3, 5],
    },
    "xgboost": {
        "clf__n_estimators": [100, 200],
        "clf__max_depth": [3, 5, 7],
        "clf__learning_rate": [0.05, 0.1],
        "clf__subsample": [0.8, 1.0],
    },
}

# Outputs
CV_COMPARISON_CSV = EVALUATION_DIR / "cv_comparison.csv"
EVALUATION_REPORT_JSON = EVALUATION_DIR / "evaluation_report.json"
BEST_MODEL_PATH = SAVED_MODELS_DIR / "best_model.joblib"
MODEL_METADATA_PATH = SAVED_MODELS_DIR / "model_metadata.json"
