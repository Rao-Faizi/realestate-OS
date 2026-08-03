"""CRM system health endpoints — RBAC tests."""

import pytest
from fastapi.testclient import TestClient

from api.deps import AuthedUser, get_current_user
from core.config import get_settings
from main import app

client = TestClient(app)

ADMIN = AuthedUser(uid="admin-1", tenant_id="acme", role="Admin")
AGENT = AuthedUser(uid="agent-1", tenant_id="acme", role="Agent")
CONTROL_PLANE_SECRET = "test-control-plane-secret"

SAMPLE_HEALTH = {
    "status": "ok",
    "environment": "development",
    "checked_at": 1.0,
    "overall_status": "healthy",
    "overall_ui_level": "green",
    "uptime_percent": 100.0,
    "latency_threshold_ms": 500,
    "services": [],
}


@pytest.fixture(autouse=True)
def clean_overrides(monkeypatch):
    monkeypatch.setenv("CONTROL_PLANE_API_SECRET", CONTROL_PLANE_SECRET)
    get_settings.cache_clear()
    monkeypatch.setattr(
        "middleware.super_admin_guard.write_audit_log",
        lambda **kwargs: "log-1",
    )
    monkeypatch.setattr(
        "api.crm._health_payload_for_tenant",
        lambda tid, force_history=False: {**SAMPLE_HEALTH, "tenant_id": tid},
    )
    monkeypatch.setattr("api.crm.write_audit_log", lambda **kwargs: "log-2")
    monkeypatch.setattr(
        "api.crm.notify_system_health_alert",
        lambda **kwargs: 1,
    )
    monkeypatch.setattr(
        "api.crm.update_tenant_system_config",
        lambda tid, updates: True,
    )
    yield
    app.dependency_overrides.clear()
    get_settings.cache_clear()


def login_as(user: AuthedUser) -> None:
    app.dependency_overrides[get_current_user] = lambda: user


def test_agent_can_read_system_status():
    login_as(AGENT)
    response = client.get("/api/crm/system-status")
    assert response.status_code == 200
    assert response.json()["overall_ui_level"] == "green"


def test_agent_can_send_health_alert():
    login_as(AGENT)
    response = client.post(
        "/api/crm/system-health/alerts",
        json={"overall_status": "unhealthy", "message": "WhatsApp down"},
    )
    assert response.status_code == 200
    assert response.json()["sent"] == 1


def test_agent_cannot_probe_without_admin():
    login_as(AGENT)
    response = client.post(
        "/api/crm/system-health/probe",
        headers={"X-Control-Plane-Secret": CONTROL_PLANE_SECRET},
    )
    assert response.status_code == 403


def test_admin_probe_requires_control_plane_secret():
    login_as(ADMIN)
    response = client.post("/api/crm/system-health/probe")
    assert response.status_code == 403


def test_admin_probe_with_secret():
    login_as(ADMIN)
    response = client.post(
        "/api/crm/system-health/probe",
        headers={"X-Control-Plane-Secret": CONTROL_PLANE_SECRET},
    )
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_admin_updates_config_with_secret():
    login_as(ADMIN)
    response = client.patch(
        "/api/crm/system-config",
        json={"latency_threshold_ms": 350},
        headers={"X-Control-Plane-Secret": CONTROL_PLANE_SECRET},
    )
    assert response.status_code == 200
    assert response.json()["latency_threshold_ms"] == 350


def test_public_health_returns_services(monkeypatch):
    monkeypatch.setattr(
        "services.health.checks.run_system_health_checks",
        lambda *args, **kwargs: SAMPLE_HEALTH,
    )
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["uptime_percent"] == 100.0
