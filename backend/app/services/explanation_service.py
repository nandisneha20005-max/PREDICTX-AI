"""SHAP-based explanations for the fitted predictive maintenance model."""
from __future__ import annotations

import logging
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
import shap
from sklearn.pipeline import Pipeline

from backend.app.services.model_service import FEATURE_COLUMNS, get_model

logger = logging.getLogger(__name__)

BACKGROUND_SIZE = 100
RANDOM_STATE = 42


@lru_cache(maxsize=1)
def _get_explainer() -> tuple[Any, Pipeline]:
    """Load a cached SHAP explainer using original training observations."""
    pipeline = get_model()

    root = Path(__file__).resolve().parents[3]
    background_path = root / "ml" / "data" / "processed" / "train_raw.csv"

    if not background_path.is_file():
        raise FileNotFoundError("SHAP background dataset is unavailable.")

    background = pd.read_csv(background_path)

    if not set(FEATURE_COLUMNS).issubset(background.columns):
        raise ValueError("SHAP background dataset has missing model features.")

    background = background.loc[:, list(FEATURE_COLUMNS)]
    background = background.sample(
        n=min(BACKGROUND_SIZE, len(background)),
        random_state=RANDOM_STATE,
    )

    prep = pipeline.named_steps["prep"]
    sanitizer = pipeline.named_steps["sanitize"]
    classifier = pipeline.named_steps["clf"]

    transformed_background = sanitizer.transform(prep.transform(background))

    explainer = shap.TreeExplainer(
        classifier,
        data=transformed_background,
        feature_perturbation="interventional",
        model_output="raw",
    )

    return explainer, pipeline


def explain_prediction(raw_features: dict[str, Any]) -> dict[str, Any] | None:
    """Return feature contributions, or None if explanation is unavailable.

    Contributions explain the model's raw output (margin/log-odds), not
    percentage-point changes in failure probability or causal effects.
    """
    try:
        if tuple(raw_features.keys()) != FEATURE_COLUMNS:
            raise ValueError("Feature order does not match model expectations.")

        explainer, pipeline = _get_explainer()

        sample = pd.DataFrame(
            [raw_features],
            columns=list(FEATURE_COLUMNS),
        )

        prep = pipeline.named_steps["prep"]
        sanitizer = pipeline.named_steps["sanitize"]
        transformed_sample = sanitizer.transform(prep.transform(sample))

        values = np.asarray(
            explainer.shap_values(transformed_sample),
            dtype=float,
        )

        if values.ndim == 3 and values.shape[-1] == 1:
            values = values[:, :, 0]

        if values.shape != (1, len(FEATURE_COLUMNS)):
            raise ValueError("Unexpected SHAP output shape.")

        base_value = float(np.asarray(explainer.expected_value).reshape(-1)[0])

        contributions = values[0]

        if not np.isfinite(base_value) or not np.isfinite(contributions).all():
            raise ValueError("SHAP returned non-finite values.")

        return {
            "explanation_type": "raw_margin",
            "base_value": base_value,
            "features": [
                {
                    "name": name,
                    "value": raw_features[name],
                    "contribution": float(contribution),
                }
                for name, contribution in zip(FEATURE_COLUMNS, contributions)
            ],
        }

    except Exception:
        logger.exception("SHAP explanation unavailable; prediction remains valid.")
        return None
