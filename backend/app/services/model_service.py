"""Model-loading service for the PREDICTX AI backend.

Loads the trained scikit-learn pipeline once, validates it, and caches it so that
API requests reuse the same in-memory object.

The pipeline already contains all preprocessing (``prep`` -> ``sanitize`` -> ``clf``).
Callers must pass RAW feature values; never apply ``ml/artifacts/preprocessor.joblib``
on top of it.

Security note: ``joblib`` uses pickle. Only load artifacts produced by this project.
"""
from __future__ import annotations

import logging
from functools import lru_cache
from pathlib import Path

import joblib
from sklearn.exceptions import NotFittedError
from sklearn.pipeline import Pipeline
from sklearn.utils.validation import check_is_fitted

logger = logging.getLogger(__name__)

# backend/app/services/model_service.py -> parents[3] is the project root,
# independent of the current working directory.
PROJECT_ROOT: Path = Path(__file__).resolve().parents[3]
MODEL_PATH: Path = PROJECT_ROOT / "ml" / "saved_models" / "best_model.joblib"

EXPECTED_STEPS: tuple[str, ...] = ("prep", "sanitize", "clf")
FEATURE_COLUMNS: tuple[str, ...] = (
    "Air temperature [K]",
    "Process temperature [K]",
    "Rotational speed [rpm]",
    "Torque [Nm]",
    "Tool wear [min]",
    "Type",
)


class ModelServiceError(Exception):
    """Base class for all model-loading failures."""


class ModelNotFoundError(ModelServiceError):
    """The model artifact file does not exist."""


class ModelLoadError(ModelServiceError):
    """The artifact exists but could not be deserialized."""


class InvalidModelError(ModelServiceError):
    """The loaded object is not the expected fitted pipeline."""


def _validate_pipeline(model: object) -> None:
    """Raise ``InvalidModelError`` unless ``model`` is the expected fitted pipeline."""
    if not isinstance(model, Pipeline):
        raise InvalidModelError(
            f"Expected a scikit-learn Pipeline, got {type(model).__name__}."
        )

    steps = list(model.named_steps)
    if steps != list(EXPECTED_STEPS):
        raise InvalidModelError(
            f"Unexpected pipeline steps {steps}; expected {list(EXPECTED_STEPS)}."
        )

    if not hasattr(model, "predict_proba"):
        raise InvalidModelError("The pipeline does not support predict_proba().")

    try:
        check_is_fitted(model)                       # final estimator (clf)
        check_is_fitted(model.named_steps["prep"])   # preprocessing
    except NotFittedError as exc:
        raise InvalidModelError(f"The pipeline is not fitted: {exc}") from exc

    # Only checkable when the model was fitted on a DataFrame.
    trained_on = getattr(model, "feature_names_in_", None)
    if trained_on is not None and tuple(trained_on) != FEATURE_COLUMNS:
        raise InvalidModelError(
            f"Model was trained on {list(trained_on)}; expected {list(FEATURE_COLUMNS)}."
        )


def load_model(path: Path = MODEL_PATH) -> Pipeline:
    """Load and validate the pipeline from ``path`` (no caching).

    Raises:
        ModelNotFoundError: the file does not exist.
        ModelLoadError: the file could not be deserialized.
        InvalidModelError: the object is not the expected fitted pipeline.
    """
    if not path.is_file():
        raise ModelNotFoundError(f"Model artifact not found: {path}")

    try:
        model = joblib.load(path)
    except Exception as exc:  # pickle can raise many exception types
        raise ModelLoadError(
            f"Failed to load model artifact {path}: {type(exc).__name__}: {exc}. "
            "If this mentions a missing module or class (e.g. ColumnNameSanitizer), "
            "make sure the module that defines it is importable and that the "
            "installed library versions match those used for training."
        ) from exc

    _validate_pipeline(model)
    logger.info("Loaded model pipeline from %s", path)
    return model


@lru_cache(maxsize=1)
def get_model() -> Pipeline:
    """Return the cached pipeline, loading it on first use.

    Failures are not cached, so a later call retries the load.
    """
    return load_model()
