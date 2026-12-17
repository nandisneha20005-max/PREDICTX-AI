"""Integration tests for PREDICTX AI FastAPI endpoints."""
from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app.core.config import get_settings
from backend.app.db.database import init_db, reset_db_state
from backend.app.main import create_app
from backend.app.services import prediction_service
from backend.app.services.model_service import FEATURE_COLUMNS, ModelNotFoundError


TEST_API_KEY = "test-predictx-api-key"


@pytest.fixture()
def client_no_db(monkeypatch):
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.setenv("API_KEY", TEST_API_KEY)
    get_settings.cache_clear()
    reset_db_state()
    app = create_app()
    with TestClient(app, headers={"X-API-Key": TEST_API_KEY}) as client:
        yield client
    reset_db_state()
    get_settings.cache_clear()


@pytest.fixture()
def client_with_db(monkeypatch, tmp_path: Path):
    db_file = tmp_path / "test_predictx.db"
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{db_file.as_posix()}")
    monkeypatch.setenv("API_KEY", TEST_API_KEY)
    get_settings.cache_clear()
    reset_db_state()
    init_db()
    app = create_app()
    with TestClient(app, headers={"X-API-Key": TEST_API_KEY}) as client:
        yield client
    reset_db_state()
    get_settings.cache_clear()


def test_health_and_readiness(client_no_db: TestClient):
    root = client_no_db.get("/")
    assert root.status_code == 200
    assert root.json()["status"] == "running"

    health = client_no_db.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "healthy"
    assert health.json()["database"]["configured"] is False

    ready = client_no_db.get("/api/health/ready")
    assert ready.status_code == 200
    body = ready.json()
    assert body["ready"] is True
    assert body["model_name"] == "xgboost"
    assert body["classification_threshold"] == 0.72
    assert body["pipeline_steps"] == ["prep", "sanitize", "clf"]
    assert body["expected_features"] == list(FEATURE_COLUMNS)


def test_readiness_returns_503_when_model_missing(client_no_db: TestClient, monkeypatch):
    def _raise_missing():
        raise ModelNotFoundError("missing")

    monkeypatch.setattr(prediction_service, "get_model", _raise_missing)
    res = client_no_db.get("/api/health/ready")
    assert res.status_code == 503
    assert res.json()["error"]["code"] == "model_unavailable"


def test_predict_endpoint_stateless(client_no_db: TestClient):
    payload = {
        "air_temperature_k": 298.1,
        "process_temperature_k": 308.6,
        "rotational_speed_rpm": 1551,
        "torque_nm": 42.8,
        "tool_wear_min": 0,
        "product_type": "M",
    }
    res = client_no_db.post("/api/predictions/predict", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert set(body.keys()) == {
        "failure_probability",
        "predicted_failure",
        "classification_threshold",
        "model_name",
        "explanation",
    }
    assert body["classification_threshold"] == 0.72
    assert body["model_name"] == "xgboost"
    assert body["predicted_failure"] is (body["failure_probability"] >= 0.72)


def test_predict_endpoint_validation_errors(client_no_db: TestClient):
    bad_payload = {
        "air_temperature_k": "298.1",  # StrictFloat rejects strings
        "process_temperature_k": 308.6,
        "rotational_speed_rpm": 1551,
        "torque_nm": 42.8,
        "tool_wear_min": 0,
        "product_type": "M",
        "unexpected": 1,
    }
    res = client_no_db.post("/api/predictions/predict", json=bad_payload)
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "validation_error"


def test_db_endpoints_return_503_when_unconfigured(client_no_db: TestClient):
    res = client_no_db.get("/api/machines")
    assert res.status_code == 503
    assert res.json()["error"]["code"] == "database_unavailable"


def test_full_machine_prediction_maintenance_alert_flow(client_with_db: TestClient):
    # 1. Create machine
    m_res = client_with_db.post(
        "/api/machines",
        json={"name": "CNC-01", "machine_type": "M", "location": "Bay A"},
    )
    assert m_res.status_code == 201
    machine = m_res.json()
    machine_id = machine["id"]

    # Duplicate machine name -> 409
    dup_res = client_with_db.post(
        "/api/machines",
        json={"name": "CNC-01", "machine_type": "M"},
    )
    assert dup_res.status_code == 409

    # 2. High-stress reading that triggers failure prediction on the real XGBoost model
    high_risk_payload = {
        "air_temperature_k": 303.5,
        "process_temperature_k": 312.0,
        "rotational_speed_rpm": 1250,
        "torque_nm": 72.5,
        "tool_wear_min": 230,
        "product_type": "L",
    }
    p_res = client_with_db.post(
        f"/api/predictions/predict?machine_id={machine_id}",
        json=high_risk_payload,
    )
    assert p_res.status_code == 200
    pred = p_res.json()
    assert pred["classification_threshold"] == 0.72

    # 3. Prediction history recorded
    hist_res = client_with_db.get(f"/api/predictions/history?machine_id={machine_id}")
    assert hist_res.status_code == 200
    history = hist_res.json()
    assert len(history) == 1
    assert history[0]["machine_id"] == machine_id

    # 4. If predicted_failure is True, alert and machine warning status were created
    alerts_res = client_with_db.get(f"/api/alerts?machine_id={machine_id}")
    assert alerts_res.status_code == 200
    alerts = alerts_res.json()
    if pred["predicted_failure"]:
        assert len(alerts) == 1
        assert alerts[0]["acknowledged"] is False
        ack_res = client_with_db.post(f"/api/alerts/{alerts[0]['id']}/acknowledge")
        assert ack_res.status_code == 200
        assert ack_res.json()["acknowledged"] is True

        m_get = client_with_db.get(f"/api/machines/{machine_id}")
        assert m_get.json()["status"] == "warning"

    # 5. Maintenance log lifecycle
    maint_res = client_with_db.post(
        "/api/maintenance",
        json={
            "machine_id": machine_id,
            "title": "Replace cutting tool",
            "maintenance_type": "corrective",
        },
    )
    assert maint_res.status_code == 201
    log_id = maint_res.json()["id"]

    patch_res = client_with_db.patch(
        f"/api/maintenance/{log_id}",
        json={"status": "completed"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "completed"
    assert patch_res.json()["completed_at"] is not None
