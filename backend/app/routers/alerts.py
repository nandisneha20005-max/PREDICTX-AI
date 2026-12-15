"""Alert listing and acknowledgement endpoints."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from backend.app.core.exceptions import ResourceNotFoundError
from backend.app.db.database import get_db
from backend.app.db.models import Alert
from backend.app.schemas.management import AlertOut

router = APIRouter(prefix="/api/alerts", tags=["Alerts"])


@router.get("", response_model=list[AlertOut])
def list_alerts(
    machine_id: int | None = Query(default=None, ge=1),
    acknowledged: bool | None = Query(default=None),
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> list[Alert]:
    stmt = select(Alert).order_by(desc(Alert.created_at), desc(Alert.id))
    if machine_id is not None:
        stmt = stmt.where(Alert.machine_id == machine_id)
    if acknowledged is not None:
        stmt = stmt.where(Alert.acknowledged == acknowledged)
    return list(db.scalars(stmt.offset(offset).limit(limit)).all())


@router.post("/{alert_id}/acknowledge", response_model=AlertOut)
def acknowledge_alert(alert_id: int, db: Session = Depends(get_db)) -> Alert:
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise ResourceNotFoundError(f"Alert {alert_id} not found.")

    if not alert.acknowledged:
        alert.acknowledged = True
        alert.acknowledged_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(alert)

    return alert
