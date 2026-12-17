"""Prediction service using the verified fitted XGBoost pipeline."""
from __future__ import annotations

import logging
from typing import Any

import numpy as np
import pandas as pd
from sklearn.pipeline import Pipeline

from backend.app.core.config import get_settings
from backend.app.schemas.prediction import (
    PredictionExplanation,
    PredictionRequest,
    PredictionResponse,
)
from backend.app.services.explanation_service import explain_prediction
from backend.app.services.model_service import FEATURE_COLUMNS, get_model

logger = logging.getLogger(__name__)


class PredictionError(Exception):
    """Raised when inference fails unexpectedly."""


def _positive_class_index(model: Pipeline) -> int:
    """Return index of class 1 in predict_proba output."""
    classes = getattr(model, "classes_", None)
    if classes is not None:
        matches = np.where(np.asarray(classes) == 1)[0]
        if len(matches) > 0:
            return int(matches[0])
    return 1


def predict_failure(
    request: PredictionRequest,
    model: Pipeline | None = None,
) -> PredictionResponse:
    """Run failure-risk prediction on raw sensor readings.

    Passes a single-row DataFrame with exact training feature names and order
    directly into the fitted pipeline (no separate preprocessing).
    """
    settings = get_settings()
    pipeline = model if model is not None else get_model()

    raw_features = request.to_model_features()
    if tuple(raw_features.keys()) != FEATURE_COLUMNS:
        raise PredictionError(
            "Feature order mismatch between request schema and model expectations."
        )

    input_df = pd.DataFrame([raw_features], columns=list(FEATURE_COLUMNS))

    try:
        probabilities = pipeline.predict_proba(input_df)
        pos_idx = _positive_class_index(pipeline)
        failure_prob = float(probabilities[0, pos_idx])
    except Exception as exc:
        logger.exception("Model inference failed")
        raise PredictionError(f"Inference failed: {type(exc).__name__}") from exc

    if not np.isfinite(failure_prob):
        raise PredictionError("Model returned a non-finite probability.")

    # Clamp tiny floating-point overshoot (e.g. 1.0000000000000002) if any.
    failure_prob = max(0.0, min(1.0, failure_prob))
    threshold = settings.classification_threshold
    predicted_failure = failure_prob >= threshold

    explanation: PredictionExplanation | None = None
    if model is None:
        try:
            raw_explanation = explain_prediction(raw_features)
            if raw_explanation is not None:
                explanation = PredictionExplanation.model_validate(raw_explanation)
        except Exception:
            logger.exception("Failed to attach SHAP explanation; prediction remains valid.")
            explanation = None

    logger.info(
        "Prediction completed: prob=%.4f threshold=%.2f predicted_failure=%s model=%s",
        failure_prob,
        threshold,
        predicted_failure,
        settings.model_name,
    )

    return PredictionResponse(
        failure_probability=failure_prob,
        predicted_failure=predicted_failure,
        classification_threshold=threshold,
        model_name=settings.model_name,
        explanation=explanation,
    )


def get_model_readiness() -> dict[str, Any]:
    """Check whether the fitted pipeline is loaded and ready for inference."""
    settings = get_settings()
    model = get_model()
    return {
        "ready": True,
        "model_name": settings.model_name,
        "classification_threshold": settings.classification_threshold,
        "pipeline_steps": list(model.named_steps),
        "expected_features": list(FEATURE_COLUMNS),
    }
