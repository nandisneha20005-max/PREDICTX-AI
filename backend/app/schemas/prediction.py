"""Pydantic v2 schemas for PREDICTX AI prediction endpoints.

Accepts raw sensor readings and validates prediction responses.
Feature aliases preserve the exact names and order expected by the trained
ML pipeline. No preprocessing or model loading happens here.
"""

from __future__ import annotations

from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictFloat,
    StrictInt,
    model_validator,
)

ProductType = Literal["L", "M", "H"]

# Accept JSON integers and floats, but reject strings and booleans.
SensorNumber = Annotated[
    StrictInt | StrictFloat,
    Field(allow_inf_nan=False),
]


class PredictionRequest(BaseModel):
    """Raw sensor readings for one machine."""

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [
                {
                    "air_temperature_k": 298.1,
                    "process_temperature_k": 308.6,
                    "rotational_speed_rpm": 1551,
                    "torque_nm": 42.8,
                    "tool_wear_min": 0,
                    "product_type": "M",
                }
            ]
        },
    )

    # Keep this order identical to the ML training feature order.
    air_temperature_k: SensorNumber = Field(
        gt=0,
        serialization_alias="Air temperature [K]",
        description="Air temperature in kelvin; must be greater than zero.",
        examples=[298.1],
    )

    process_temperature_k: SensorNumber = Field(
        gt=0,
        serialization_alias="Process temperature [K]",
        description="Process temperature in kelvin; must be greater than zero.",
        examples=[308.6],
    )

    rotational_speed_rpm: SensorNumber = Field(
        ge=0,
        serialization_alias="Rotational speed [rpm]",
        description="Rotational speed in revolutions per minute.",
        examples=[1551],
    )

    torque_nm: SensorNumber = Field(
        ge=0,
        serialization_alias="Torque [Nm]",
        description="Torque in newton-metres.",
        examples=[42.8],
    )

    tool_wear_min: SensorNumber = Field(
        ge=0,
        serialization_alias="Tool wear [min]",
        description="Accumulated tool wear in minutes.",
        examples=[0],
    )

    product_type: ProductType = Field(
        serialization_alias="Type",
        description="Product type: L, M or H.",
        examples=["M"],
    )

    def to_model_features(self) -> dict[str, int | float | str]:
        """Return raw features using the exact ML training column names."""
        return self.model_dump(by_alias=True)


class PredictionResponse(BaseModel):
    """Validated result of one machine failure-risk prediction."""

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "examples": [
                {
                    "failure_probability": 0.08,
                    "predicted_failure": False,
                    "classification_threshold": 0.72,
                    "model_name": "xgboost",
                }
            ]
        },
    )

    failure_probability: float = Field(
        ge=0,
        le=1,
        allow_inf_nan=False,
        description="Predicted failure probability, between 0 and 1.",
        examples=[0.08],
    )

    predicted_failure: bool = Field(
        description=(
            "True when failure probability is greater than or equal "
            "to the classification threshold."
        ),
        examples=[False],
    )

    classification_threshold: float = Field(
        ge=0,
        le=1,
        allow_inf_nan=False,
        description="Classification threshold used by the prediction model.",
        examples=[0.72],
    )

    model_name: str = Field(
        min_length=1,
        description="Identifier of the model that generated the prediction.",
        examples=["xgboost"],
    )

    @model_validator(mode="after")
    def validate_prediction_consistency(self) -> "PredictionResponse":
        """Ensure the predicted label agrees with the probability threshold."""
        expected_failure = (
            self.failure_probability >= self.classification_threshold
        )

        if self.predicted_failure != expected_failure:
            raise ValueError(
                "predicted_failure must be True when failure_probability "
                "is greater than or equal to classification_threshold, "
                "and False otherwise."
            )

        return self
