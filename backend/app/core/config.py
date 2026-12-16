"""Application configuration loaded from environment variables."""
from __future__ import annotations

import json
import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

from backend.app.services.model_service import PROJECT_ROOT

load_dotenv(PROJECT_ROOT / ".env.local", override=False)
load_dotenv(PROJECT_ROOT / ".env", override=False)

MODEL_METADATA_PATH: Path = PROJECT_ROOT / "ml" / "saved_models" / "model_metadata.json"
DEFAULT_THRESHOLD: float = 0.72
DEFAULT_MODEL_NAME: str = "xgboost"


@dataclass(frozen=True)
class Settings:
    app_name: str
    app_env: str
    debug: bool
    log_level: str
    database_url: str | None
    api_key: str | None
    classification_threshold: float
    model_name: str


@lru_cache(maxsize=1)
def get_model_metadata() -> dict:
    """Read model metadata JSON if present; return empty dict otherwise."""
    if not MODEL_METADATA_PATH.is_file():
        return {}
    try:
        return json.loads(MODEL_METADATA_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached application settings."""
    metadata = get_model_metadata()
    raw_db_url = os.getenv("DATABASE_URL", "").strip() or None
    raw_api_key = os.getenv("API_KEY", "").strip() or None
    return Settings(
        app_name=os.getenv("APP_NAME", "PREDICTX AI API"),
        app_env=os.getenv("APP_ENV", "development"),
        debug=os.getenv("DEBUG", "false").lower() in {"1", "true", "yes"},
        log_level=os.getenv("LOG_LEVEL", "INFO").upper(),
        database_url=raw_db_url,
        api_key=raw_api_key,
        classification_threshold=DEFAULT_THRESHOLD,
        model_name=str(metadata.get("selected_model") or DEFAULT_MODEL_NAME),
    )
