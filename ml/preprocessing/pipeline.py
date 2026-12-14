"""scikit-learn preprocessing pipeline and imbalance helpers (fit on TRAIN only)."""
import numpy as np
import pandas as pd
from imblearn.over_sampling import SMOTENC
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OrdinalEncoder, StandardScaler
from sklearn.utils.class_weight import compute_class_weight

from . import config


def build_preprocessor() -> ColumnTransformer:
    """Unfitted preprocessor.

    Output columns: 5 scaled numeric features, then `Type` as an ordinal code (L=0, M=1, H=2).
    Imputers are a safety net for future inference data (the training data has no NaNs).
    """
    numeric = Pipeline([
        ("impute", SimpleImputer(strategy="median")),
        ("scale", StandardScaler()),
    ])
    categorical = Pipeline([
        ("impute", SimpleImputer(strategy="most_frequent")),
        ("encode", OrdinalEncoder(categories=[config.TYPE_ORDER], handle_unknown="error")),
    ])
    pre = ColumnTransformer(
        [("num", numeric, config.NUMERIC_FEATURES),
         ("cat", categorical, [config.CATEGORICAL_FEATURE])],
        verbose_feature_names_out=False,
    )
    pre.set_output(transform="pandas")
    return pre


def compute_class_weights(y_train: pd.Series) -> dict:
    """Balanced class weights and scale_pos_weight, computed from TRAIN labels only."""
    classes = np.array([0, 1])
    w = compute_class_weight("balanced", classes=classes, y=y_train.to_numpy())
    n_neg, n_pos = int((y_train == 0).sum()), int((y_train == 1).sum())
    return {
        "class_weight": {"0": float(w[0]), "1": float(w[1])},
        "scale_pos_weight": n_neg / n_pos,
        "train_counts": {"0": n_neg, "1": n_pos},
    }


def apply_smotenc(X_train: pd.DataFrame, y_train: pd.Series):
    """SMOTENC on the already-scaled TRAIN set; `Type` is treated as categorical.

    Original rows come first, synthetic rows are appended (imblearn behaviour).
    """
    cat_idx = [X_train.columns.get_loc(config.CATEGORICAL_FEATURE)]
    smote = SMOTENC(
        categorical_features=cat_idx,
        sampling_strategy=config.SMOTE_SAMPLING_STRATEGY,
        k_neighbors=config.SMOTE_K_NEIGHBORS,
        random_state=config.RANDOM_STATE,
    )
    X_res, y_res = smote.fit_resample(X_train.to_numpy(), y_train.to_numpy())
    X_res = pd.DataFrame(X_res, columns=X_train.columns)
    y_res = pd.Series(y_res, name=config.TARGET)
    return X_res, y_res
