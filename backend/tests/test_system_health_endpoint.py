"""Control Plane system health endpoint tests — FTLD Ticket 13."""

import pytest
from fastapi.testclient import TestClient

from core.config import get_settings
from main import app

client = TestClient(app)
CONTROL_PLANE_SECRET = "test-control-plane-secret"


@pytest.fixture(autouse=True)
def clean_overrides(monkeypatch):
    monkeypatch.setenv("CONTROL_PLANE_API_SECRET", CONTROL_PLANE_SECRET)
    monkeypatch.setattr(
        "middleware.super_admin_guard.write_audit_log",
        lambda **kwargs: "mock-log-id",
    )
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def control_plane_headers() -> dict[str, str]:
    return {"X-Control-Plane-Secret": CONTROL_PLANE_SECRET}


def test_system_health_requires_control_plane_secret():
    response = client.get("/api/control-plane/system-health")
    assert response.status_code == 403


def test_system_health_returns_probe_payload(monkeypatch):
    monkeypatch.setattr(
        "api.control_plane.run_system_health_checks",
        lambda *args, **kwargs: {
            "checked_at": 1_700_000_000.0,
            "overall_status": "healthy",
            "overall_ui_level": "green",
            "uptime_percent": 100.0,
            "latency_threshold_ms": 500,
            "services": [],
            "status": "ok",
            "environment": "development",
        },
    )
    response = client.get(
        "/api/control-plane/system-health",
        headers=control_plane_headers(),
    )
    assert response.status_code == 200
    body = response.json()
    assert body["overall_status"] == "healthy"
    assert body["latency_threshold_ms"] == 500
