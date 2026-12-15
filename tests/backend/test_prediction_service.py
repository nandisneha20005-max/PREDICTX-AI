"""Unit tests for backend prediction service."""
from __future__ import annotations

import numpy as np
import pandas as pd
import pytest

from backend.app.schemas.prediction import PredictionRequest
from backend.app.services.model_service import FEATURE_COLUMNS, get_model
from backend.app.services.prediction_service import PredictionError, predict_failure


def _sample_request(**overrides) -> PredictionRequest:
    data = {
        "air_temperature_k": 298.1,
        "process_temperature_k": 308.6,
        "rotational_speed_rpm": 1551,
        "torque_nm": 42.8,
        "tool_wear_min": 0,
        "product_type": "M",
    }
    data.update(overrides)
    return PredictionRequest(**data)


def test_predict_failure_with_real_pipeline():
    req = _sample_request()
    res = predict_failure(req)

    assert 0.0 <= res.failure_probability <= 1.0
    assert res.classification_threshold == 0.72
    assert res.model_name == "xgboost"
    assert res.predicted_failure is (res.failure_probability >= 0.72)


def test_predict_failure_preserves_exact_feature_names_and_order():
    real_model = get_model()
    captured = {}

    class SpyPipeline:
        named_steps = real_model.named_steps
        classes_ = np.array([0, 1])

        def predict_proba(self, X: pd.DataFrame):
            captured["columns"] = list(X.columns)
            captured["shape"] = X.shape
            return real_model.predict_proba(X)

    res = predict_failure(_sample_request(), model=SpyPipeline())  # type: ignore[arg-type]
    assert captured["columns"] == list(FEATURE_COLUMNS)
    assert captured["shape"] == (1, 6)
    assert 0.0 <= res.failure_probability <= 1.0


@pytest.mark.parametrize(
    ("prob", "expected"),
    [
        (0.7199, False),
        (0.72, True),
        (0.95, True),
    ],
)
def test_predict_failure_threshold_boundary(prob: float, expected: bool):
    class BoundaryModel:
        classes_ = np.array([0, 1])

        def predict_proba(self, X):
            return np.array([[1.0 - prob, prob]])

    res = predict_failure(_sample_request(), model=BoundaryModel())  # type: ignore[arg-type]
    assert res.failure_probability == pytest.approx(prob)
    assert res.predicted_failure is expected
    assert res.classification_threshold == 0.72


def test_predict_failure_raises_prediction_error_on_nan():
    class BadModel:
        classes_ = np.array([0, 1])

        def predict_proba(self, X):
            return np.array([[np.nan, np.nan]])

    with pytest.raises(PredictionError):
        predict_failure(_sample_request(), model=BadModel())  # type: ignore[arg-type]
