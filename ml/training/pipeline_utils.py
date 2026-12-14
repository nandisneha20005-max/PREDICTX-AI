"""Leakage-free pipeline builders for Phase 4 training."""
from imblearn.over_sampling import SMOTENC
from imblearn.pipeline import Pipeline as ImbPipeline
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline as SkPipeline
from sklearn.tree import DecisionTreeClassifier
from xgboost import XGBClassifier

from ml.preprocessing import config as pre_config
from ml.preprocessing.pipeline import build_preprocessor


class ColumnNameSanitizer(BaseEstimator, TransformerMixin):
    """Replace '[', ']', '<' in DataFrame column names for XGBoost compatibility."""

    def fit(self, X, y=None):
        return self

    def transform(self, X):
        if isinstance(X, pd.DataFrame):
            out = X.copy()
            out.columns = [
                str(c).replace("[", "(").replace("]", ")").replace("<", "_")
                for c in out.columns
            ]
            return out
        return X


def get_categorical_feature_index() -> int:
    """Return index of `Type` in build_preprocessor() output (5 numeric features first)."""
    return len(pre_config.NUMERIC_FEATURES)


def make_estimator(model_name: str, strategy: str, scale_pos_weight: float):
    """Create an unfitted classifier configured for the requested imbalance strategy."""
    cw = "balanced" if strategy == "class_weight" else None
    spw = scale_pos_weight if strategy == "class_weight" else 1.0

    if model_name == "logistic_regression":
        return LogisticRegression(
            max_iter=1000, class_weight=cw, random_state=pre_config.RANDOM_STATE
        )
    if model_name == "decision_tree":
        return DecisionTreeClassifier(
            class_weight=cw, random_state=pre_config.RANDOM_STATE
        )
    if model_name == "random_forest":
        return RandomForestClassifier(
            class_weight=cw, random_state=pre_config.RANDOM_STATE, n_jobs=-1
        )
    if model_name == "xgboost":
        return XGBClassifier(
            scale_pos_weight=spw,
            eval_metric="logloss",
            random_state=pre_config.RANDOM_STATE,
            n_jobs=-1,
        )
    raise ValueError(f"Unknown model_name: {model_name}")


def build_training_pipeline(model_name: str, strategy: str, scale_pos_weight: float):
    """Build an unfitted leakage-free pipeline (preprocessor + optional SMOTENC + clf)."""
    steps = [("prep", build_preprocessor())]

    if strategy == "smotenc":
        cat_idx = get_categorical_feature_index()
        steps.append((
            "smote",
            SMOTENC(
                categorical_features=[cat_idx],
                sampling_strategy=pre_config.SMOTE_SAMPLING_STRATEGY,
                k_neighbors=pre_config.SMOTE_K_NEIGHBORS,
                random_state=pre_config.RANDOM_STATE,
            ),
        ))

    if model_name == "xgboost":
        steps.append(("sanitize", ColumnNameSanitizer()))

    steps.append(("clf", make_estimator(model_name, strategy, scale_pos_weight)))

    if strategy == "smotenc":
        return ImbPipeline(steps)
    return SkPipeline(steps)
