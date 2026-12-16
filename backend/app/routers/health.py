"""Health and model-readiness endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends

from backend.app.core.security import require_api_key
from backend.app.db.database import check_db_health
from backend.app.services.prediction_service import get_model_readiness

router = APIRouter(prefix="/api/health", tags=["Health"])


@router.get("")
def health_check() -> dict:
    """Liveness endpoint."""
    return {
        "status": "healthy",
        "project": "PREDICTX AI",
        "database": check_db_health(),
    }


@router.get("/ready", dependencies=[Depends(require_api_key)])
def readiness_check() -> dict:
    """Readiness endpoint verifying the ML pipeline is loaded and valid."""
    readiness = get_model_readiness()
    readiness["database"] = check_db_health()
    return readiness
