"""SQLAlchemy 2.x engine and session management (PostgreSQL via psycopg3)."""
from __future__ import annotations

import logging
from collections.abc import Generator

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from backend.app.core.config import get_settings
from backend.app.core.exceptions import DatabaseNotConfiguredError

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


_engine: Engine | None = None
_session_factory: sessionmaker[Session] | None = None


def _normalize_database_url(url: str) -> str:
    """Normalize PostgreSQL URLs to use psycopg v3 driver."""
    if url.startswith("postgres://"):
        return "postgresql+psycopg://" + url[len("postgres://") :]
    if url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


def reset_db_state() -> None:
    """Dispose cached engine/session factory (used in tests or config reloads)."""
    global _engine, _session_factory
    if _engine is not None:
        _engine.dispose()
    _engine = None
    _session_factory = None


def get_engine(database_url: str | None = None) -> Engine | None:
    """Return cached SQLAlchemy engine, or None if DATABASE_URL is not configured."""
    global _engine, _session_factory
    url = database_url or get_settings().database_url
    if not url:
        return None

    if _engine is None or database_url is not None:
        normalized = _normalize_database_url(url)
        connect_args = {"check_same_thread": False} if normalized.startswith("sqlite") else {}
        engine = create_engine(
            normalized,
            pool_pre_ping=True,
            connect_args=connect_args,
        )
        if database_url is not None:
            return engine
        _engine = engine
        _session_factory = sessionmaker(bind=_engine, autocommit=False, autoflush=False)
    return _engine


def get_session_factory() -> sessionmaker[Session] | None:
    """Return cached sessionmaker if database is configured."""
    if _session_factory is None:
        get_engine()
    return _session_factory


def init_db() -> bool:
    """Create database tables if DATABASE_URL is configured. Returns True if initialized."""
    engine = get_engine()
    if engine is None:
        logger.info("DATABASE_URL not set; skipping database table initialization.")
        return False

    # Import models so metadata is populated before create_all.
    from backend.app.db import models as _models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    logger.info("Database tables verified/created.")
    return True


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a DB session or raises 503 if unconfigured."""
    factory = get_session_factory()
    if factory is None:
        raise DatabaseNotConfiguredError(
            "PostgreSQL database is not configured (set DATABASE_URL)."
        )
    db = factory()
    try:
        yield db
    finally:
        db.close()


def get_optional_db() -> Generator[Session | None, None, None]:
    """FastAPI dependency that yields a DB session if configured, else None."""
    factory = get_session_factory()
    if factory is None:
        yield None
        return
    db = factory()
    try:
        yield db
    finally:
        db.close()


def check_db_health() -> dict[str, object]:
    """Check database configuration and connectivity."""
    engine = get_engine()
    if engine is None:
        return {"configured": False, "connected": False}
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"configured": True, "connected": True}
    except Exception as exc:
        logger.warning("Database health check failed: %s", exc)
        return {"configured": True, "connected": False, "error": type(exc).__name__}
