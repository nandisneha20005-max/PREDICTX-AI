"""Maintenance log management endpoints."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from backend.app.core.exceptions import ResourceNotFoundError
from backend.app.db.database import get_db
from backend.app.db.models import Machine, MaintenanceLog
from backend.app.schemas.management import MaintenanceCreate, MaintenanceOut, MaintenanceUpdate

router = APIRouter(prefix="/api/maintenance", tags=["Maintenance"])


@router.post("", response_model=MaintenanceOut, status_code=status.HTTP_201_CREATED)
def create_maintenance_log(
    payload: MaintenanceCreate,
    db: Session = Depends(get_db),
) -> MaintenanceLog:
    machine = db.get(Machine, payload.machine_id)
    if machine is None:
        raise ResourceNotFoundError(f"Machine {payload.machine_id} not found.")

    log = MaintenanceLog(
        machine_id=payload.machine_id,
        title=payload.title,
        description=payload.description,
        maintenance_type=payload.maintenance_type,
        status=payload.status,
        scheduled_at=payload.scheduled_at,
        completed_at=datetime.now(timezone.utc) if payload.status == "completed" else None,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


@router.get("", response_model=list[MaintenanceOut])
def list_maintenance_logs(
    machine_id: int | None = Query(default=None, ge=1),
    status_filter: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[MaintenanceLog]:
    stmt = select(MaintenanceLog).order_by(desc(MaintenanceLog.created_at), desc(MaintenanceLog.id))
    if machine_id is not None:
        stmt = stmt.where(MaintenanceLog.machine_id == machine_id)
    if status_filter is not None:
        stmt = stmt.where(MaintenanceLog.status == status_filter)
    return list(db.scalars(stmt.offset(offset).limit(limit)).all())


@router.patch("/{log_id}", response_model=MaintenanceOut)
def update_maintenance_log(
    log_id: int,
    payload: MaintenanceUpdate,
    db: Session = Depends(get_db),
) -> MaintenanceLog:
    log = db.get(MaintenanceLog, log_id)
    if log is None:
        raise ResourceNotFoundError(f"Maintenance log {log_id} not found.")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(log, field, value)

    if updates.get("status") == "completed" and log.completed_at is None:
        log.completed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(log)
    return log
