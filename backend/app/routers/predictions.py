"""Prediction and prediction-history endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from backend.app.core.exceptions import DatabaseNotConfiguredError, ResourceNotFoundError
from backend.app.db.database import get_db, get_optional_db
from backend.app.db.models import Alert, Machine, PredictionRecord
from backend.app.schemas.management import PredictionRecordOut
from backend.app.schemas.prediction import PredictionRequest, PredictionResponse
from backend.app.services.prediction_service import predict_failure

router = APIRouter(prefix="/api/predictions", tags=["Predictions"])


@router.post("/predict", response_model=PredictionResponse)
def predict(
    payload: PredictionRequest,
    machine_id: int | None = Query(default=None, ge=1),
    db: Session | None = Depends(get_optional_db),
) -> PredictionResponse:
    """Predict machine failure probability from raw sensor readings."""
    machine: Machine | None = None
    if machine_id is not None:
        if db is None:
            raise DatabaseNotConfiguredError(
                "machine_id requires PostgreSQL to be configured (DATABASE_URL)."
            )
        machine = db.get(Machine, machine_id)
        if machine is None:
            raise ResourceNotFoundError(f"Machine {machine_id} not found.")

    result = predict_failure(payload)

    if db is not None:
        record = PredictionRecord(
            machine_id=machine_id,
            air_temperature_k=float(payload.air_temperature_k),
            process_temperature_k=float(payload.process_temperature_k),
            rotational_speed_rpm=float(payload.rotational_speed_rpm),
            torque_nm=float(payload.torque_nm),
            tool_wear_min=float(payload.tool_wear_min),
            product_type=payload.product_type,
            failure_probability=result.failure_probability,
            predicted_failure=result.predicted_failure,
            classification_threshold=result.classification_threshold,
            model_name=result.model_name,
        )
        db.add(record)
        db.flush()

        if result.predicted_failure:
            target_label = f"Machine '{machine.name}'" if machine else "Unassigned machine"
            alert = Alert(
                machine_id=machine_id,
                prediction_id=record.id,
                severity="high",
                title=f"High failure risk detected ({result.failure_probability:.1%})",
                message=(
                    f"{target_label} exceeded threshold "
                    f"{result.classification_threshold:.2f} "
                    f"(probability={result.failure_probability:.4f})."
                ),
            )
            db.add(alert)
            if machine is not None and machine.status == "operational":
                machine.status = "warning"

        db.commit()

    return result


@router.get("/history", response_model=list[PredictionRecordOut])
def prediction_history(
    machine_id: int | None = Query(default=None, ge=1),
    predicted_failure: bool | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[PredictionRecord]:
    """Return persisted prediction history ordered newest first."""
    stmt = select(PredictionRecord).order_by(desc(PredictionRecord.created_at), desc(PredictionRecord.id))
    if machine_id is not None:
        stmt = stmt.where(PredictionRecord.machine_id == machine_id)
    if predicted_failure is not None:
        stmt = stmt.where(PredictionRecord.predicted_failure == predicted_failure)
    stmt = stmt.offset(offset).limit(limit)
    return list(db.scalars(stmt).all())
