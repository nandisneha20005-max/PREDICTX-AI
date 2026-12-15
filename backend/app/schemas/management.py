"""Pydantic v2 schemas for machines, prediction history, maintenance, and alerts."""
from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from backend.app.schemas.prediction import ProductType

MachineStatus = Literal["operational", "warning", "maintenance", "offline"]
MaintenanceType = Literal["preventive", "corrective", "inspection"]
MaintenanceStatus = Literal["scheduled", "in_progress", "completed"]
AlertSeverity = Literal["low", "medium", "high"]


class MachineCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=120)
    machine_type: ProductType
    location: str | None = Field(default=None, max_length=200)
    status: MachineStatus = "operational"


class MachineUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, min_length=1, max_length=120)
    machine_type: ProductType | None = None
    location: str | None = Field(default=None, max_length=200)
    status: MachineStatus | None = None


class MachineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    machine_type: str
    location: str | None
    status: str
    created_at: datetime
    updated_at: datetime


class PredictionRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    machine_id: int | None
    air_temperature_k: float
    process_temperature_k: float
    rotational_speed_rpm: float
    torque_nm: float
    tool_wear_min: float
    product_type: str
    failure_probability: float
    predicted_failure: bool
    classification_threshold: float
    model_name: str
    created_at: datetime


class MaintenanceCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    machine_id: int
    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    maintenance_type: MaintenanceType = "preventive"
    status: MaintenanceStatus = "scheduled"
    scheduled_at: datetime | None = None


class MaintenanceUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    maintenance_type: MaintenanceType | None = None
    status: MaintenanceStatus | None = None
    scheduled_at: datetime | None = None
    completed_at: datetime | None = None


class MaintenanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    machine_id: int
    title: str
    description: str | None
    maintenance_type: str
    status: str
    scheduled_at: datetime | None
    completed_at: datetime | None
    created_at: datetime


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    machine_id: int | None
    prediction_id: int | None
    severity: str
    title: str
    message: str
    acknowledged: bool
    acknowledged_at: datetime | None
    created_at: datetime
