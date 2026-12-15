"""Machine management CRUD endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from backend.app.core.exceptions import ResourceNotFoundError
from backend.app.db.database import get_db
from backend.app.db.models import Machine
from backend.app.schemas.management import MachineCreate, MachineOut, MachineUpdate

router = APIRouter(prefix="/api/machines", tags=["Machines"])


@router.post("", response_model=MachineOut, status_code=status.HTTP_201_CREATED)
def create_machine(payload: MachineCreate, db: Session = Depends(get_db)) -> Machine:
    machine = Machine(
        name=payload.name,
        machine_type=payload.machine_type,
        location=payload.location,
        status=payload.status,
    )
    db.add(machine)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Machine with name '{payload.name}' already exists.",
        ) from exc
    db.refresh(machine)
    return machine


@router.get("", response_model=list[MachineOut])
def list_machines(
    status_filter: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[Machine]:
    stmt = select(Machine).order_by(Machine.id)
    if status_filter is not None:
        stmt = stmt.where(Machine.status == status_filter)
    return list(db.scalars(stmt.offset(offset).limit(limit)).all())


@router.get("/{machine_id}", response_model=MachineOut)
def get_machine(machine_id: int, db: Session = Depends(get_db)) -> Machine:
    machine = db.get(Machine, machine_id)
    if machine is None:
        raise ResourceNotFoundError(f"Machine {machine_id} not found.")
    return machine


@router.patch("/{machine_id}", response_model=MachineOut)
def update_machine(
    machine_id: int,
    payload: MachineUpdate,
    db: Session = Depends(get_db),
) -> Machine:
    machine = db.get(Machine, machine_id)
    if machine is None:
        raise ResourceNotFoundError(f"Machine {machine_id} not found.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(machine, field, value)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Machine name already exists.",
        ) from exc
    db.refresh(machine)
    return machine


@router.delete("/{machine_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_machine(machine_id: int, db: Session = Depends(get_db)) -> None:
    machine = db.get(Machine, machine_id)
    if machine is None:
        raise ResourceNotFoundError(f"Machine {machine_id} not found.")
    db.delete(machine)
    db.commit()
