
"""Prediction request and response schemas."""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

ProductType = Literal["L", "M", "H"]


class PredictionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)

    air_temperature_k: float = Field(alias="Air temperature [K]", gt=0)
    process_temperature_k: float = Field(alias="Process temperature [K]", gt=0)
    rotational_speed_rpm: float = Field(alias="Rotational speed [rpm]", gt=0)
    torque_nm: float = Field(alias="Torque [Nm]", ge=0)
    tool_wear_min: float = Field(alias="Tool wear [min]", ge=0)
    product_type: ProductType = Field(alias="Type")

    def to_model_features(self) -> dict[str, Any]:
        return {
            "Air temperature [K]": self.air_temperature_k,
            "Process temperature [K]": self.process_temperature_k,
            "Rotational speed [rpm]": self.rotational_speed_rpm,
            "Torque [Nm]": self.torque_nm,
            "Tool wear [min]": self.tool_wear_min,
            "Type": self.product_type,
        }


class FeatureContribution(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str
    value: float | str
    contribution: float


class PredictionExplanation(BaseModel):
    model_config = ConfigDict(extra="forbid")

    explanation_type: Literal["raw_margin"]
    base_value: float
    features: list[FeatureContribution]


class PredictionResponse(BaseModel):
    model_config = ConfigDict(extra="forbid")

    failure_probability: float = Field(ge=0.0, le=1.0)
    predicted_failure: bool
    classification_threshold: float = Field(ge=0.0, le=1.0)
    model_name: str
    explanation: PredictionExplanation | None = None

    @model_validator(mode="after")
    def validate_prediction_consistency(self):
        expected = self.failure_probability >= self.classification_threshold
        if self.predicted_failure is not expected:
            raise ValueError(
                "predicted_failure must match failure_probability and threshold"
            )
        return self
