"""FastAPI application entrypoint for PREDICTX AI."""
from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request

from backend.app.core.config import get_settings
from backend.app.core.exceptions import register_exception_handlers
from backend.app.core.logging import configure_logging
from backend.app.core.security import require_api_key
from backend.app.db.database import init_db
from backend.app.routers import alerts, health, machines, maintenance, predictions
from backend.app.services.model_service import ModelServiceError, get_model

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize logging, optional DB tables, and warm up the ML pipeline."""
    settings = get_settings()
    configure_logging(settings.log_level)
    logger.info("Starting %s (env=%s)", settings.app_name, settings.app_env)

    try:
        init_db()
    except Exception:
        logger.exception("Database initialization failed during startup")

    try:
        get_model()
    except ModelServiceError as exc:
        logger.warning("ML pipeline not ready at startup: %s", exc)

    yield
    logger.info("Shutting down %s", settings.app_name)


def create_app() -> FastAPI:
    """Construct and configure the FastAPI application."""
    settings = get_settings()
    configure_logging(settings.log_level)

    is_prod = settings.app_env.lower() == "production"

    application = FastAPI(
        title="PREDICTX AI API",
        description="AI-powered Predictive Maintenance System",
        version="1.0.0",
        debug=settings.debug,
        docs_url=None if is_prod else "/docs",
        redoc_url=None if is_prod else "/redoc",
        openapi_url=None if is_prod else "/openapi.json",
        lifespan=lifespan,
    )

    register_exception_handlers(application)

    @application.middleware("http")
    async def log_requests(request: Request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        elapsed_ms = (time.perf_counter() - start) * 1000.0
        logger.info(
            "%s %s -> %d (%.2fms)",
            request.method,
            request.url.path,
            response.status_code,
            elapsed_ms,
        )
        return response

    @application.get("/")
    def home():
        return {
            "message": "Welcome to PREDICTX AI",
            "status": "running",
        }

    auth_deps = [Depends(require_api_key)]
    application.include_router(health.router)
    application.include_router(predictions.router, dependencies=auth_deps)
    application.include_router(machines.router, dependencies=auth_deps)
    application.include_router(maintenance.router, dependencies=auth_deps)
    application.include_router(alerts.router, dependencies=auth_deps)

    return application


app = create_app()
