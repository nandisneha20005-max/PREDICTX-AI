"""Tests for server-to-server X-API-Key authentication."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from backend.app.core.config import get_settings
from backend.app.db.database import reset_db_state
from backend.app.main import create_app

VALID_KEY = "unit-test-secret-key"

SAMPLE_PREDICTION_PAYLOAD = {
    "air_temperature_k": 298.1,
    "process_temperature_k": 308.6,
    "rotational_speed_rpm": 1551,
    "torque_nm": 42.8,
    "tool_wear_min": 0,
    "product_type": "M",
}


@pytest.fixture()
def auth_client(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("API_KEY", VALID_KEY)
    get_settings.cache_clear()
    reset_db_state()
    app = create_app()
    with TestClient(app) as client:
        yield client
    reset_db_state()
    get_settings.cache_clear()


@pytest.fixture()
def unconfigured_auth_client(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("API_KEY", "")
    get_settings.cache_clear()
    reset_db_state()
    app = create_app()
    with TestClient(app) as client:
        yield client
    reset_db_state()
    get_settings.cache_clear()


def test_public_endpoints_accessible_without_api_key(
    auth_client: TestClient,
    unconfigured_auth_client: TestClient,
):
    for client in (auth_client, unconfigured_auth_client):
        root = client.get("/")
        assert root.status_code == 200
        assert root.json()["status"] == "running"

        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["status"] == "healthy"


@pytest.mark.parametrize(
    ("method", "path", "json_body"),
    [
        ("GET", "/api/health/ready", None),
        ("POST", "/api/predictions/predict", SAMPLE_PREDICTION_PAYLOAD),
        ("GET", "/api/predictions/history", None),
        ("GET", "/api/machines", None),
        ("GET", "/api/alerts", None),
        ("GET", "/api/maintenance", None),
    ],
)
def test_protected_endpoints_fail_closed_when_api_key_unconfigured(
    unconfigured_auth_client: TestClient,
    method: str,
    path: str,
    json_body: dict | None,
):
    res = unconfigured_auth_client.request(method, path, json=json_body)
    assert res.status_code == 503


@pytest.mark.parametrize(
    ("method", "path", "json_body"),
    [
        ("GET", "/api/health/ready", None),
        ("POST", "/api/predictions/predict", SAMPLE_PREDICTION_PAYLOAD),
        ("GET", "/api/predictions/history", None),
        ("GET", "/api/machines", None),
        ("GET", "/api/alerts", None),
        ("GET", "/api/maintenance", None),
    ],
)
def test_protected_endpoints_reject_missing_and_invalid_key(
    auth_client: TestClient,
    method: str,
    path: str,
    json_body: dict | None,
):
    missing = auth_client.request(method, path, json=json_body)
    assert missing.status_code == 401

    invalid = auth_client.request(
        method,
        path,
        json=json_body,
        headers={"X-API-Key": "wrong-key"},
    )
    assert invalid.status_code == 401


def test_protected_endpoints_accept_valid_key(auth_client: TestClient):
    headers = {"X-API-Key": VALID_KEY}

    ready = auth_client.get("/api/health/ready", headers=headers)
    assert ready.status_code == 200
    assert ready.json()["ready"] is True

    pred = auth_client.post(
        "/api/predictions/predict",
        json=SAMPLE_PREDICTION_PAYLOAD,
        headers=headers,
    )
    assert pred.status_code == 200
    assert pred.json()["model_name"] == "xgboost"
