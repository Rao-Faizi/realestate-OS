"""Audit logging & Super Admin route enforcement — FTLD Ticket 15."""

import pytest
from fastapi.testclient import TestClient

from api.deps import AuthedUser, get_current_user
from core.config import get_settings
from main import app

client = TestClient(app)

ADMIN = AuthedUser(uid="admin-1", tenant_id="acme", role="Admin")
AGENT = AuthedUser(uid="agent-1", tenant_id="acme", role="Agent")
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
    app.dependency_overrides.clear()
    get_settings.cache_clear()


def login_as(user: AuthedUser) -> None:
    app.dependency_overrides[get_current_user] = lambda: user


def control_plane_headers() -> dict[str, str]:
    return {"X-Control-Plane-Secret": CONTROL_PLANE_SECRET}


# --- Super Admin guard (15.3.2) -----------------------------------------


def test_super_admin_blocked_on_lead_messages(monkeypatch):
    audit_calls: list[dict] = []
    monkeypatch.setattr(
        "middleware.super_admin_guard.write_audit_log",
        lambda **kwargs: audit_calls.append(kwargs) or "log-1",
    )
    response = client.post(
        "/api/crm/leads/lead-1/messages",
        json={"text": "peek"},
        headers=control_plane_headers(),
    )
    assert response.status_code == 403
    assert audit_calls
    assert audit_calls[0]["result"] == "BLOCKED"
    assert audit_calls[0]["action_type"] == "CHAT_ACCESS_BLOCKED"
    assert audit_calls[0]["actor_role"] == "Super Admin"


def test_super_admin_blocked_on_property_create():
    response = client.post(
        "/api/crm/properties",
        json={
            "title": "Test",
            "price": 100_000,
            "location": "City",
            "type": "House",
        },
        headers=control_plane_headers(),
    )
    assert response.status_code == 403


def test_super_admin_can_suspend_tenant(monkeypatch):
    audit_calls: list[dict] = []
    monkeypatch.setattr("api.control_plane.get_tenant", lambda tid: {"tenant_id": tid})
    monkeypatch.setattr("api.control_plane.suspend_tenant", lambda tid: True)
    monkeypatch.setattr(
        "api.control_plane.write_audit_log",
        lambda **kwargs: audit_calls.append(kwargs) or "log-2",
    )
    response = client.post(
        "/api/control-plane/tenants/acme/suspend",
        headers=control_plane_headers(),
    )
    assert response.status_code == 200
    assert response.json()["is_suspended"] is True
    assert audit_calls[0]["action_type"] == "TENANT_SUSPENDED"
    assert audit_calls[0]["result"] == "ALLOWED"


def test_invalid_control_plane_secret_rejected(monkeypatch):
    monkeypatch.setattr("api.control_plane.get_tenant", lambda tid: {"tenant_id": tid})
    response = client.post(
        "/api/control-plane/tenants/acme/suspend",
        headers={"X-Control-Plane-Secret": "wrong"},
    )
    assert response.status_code == 403


# --- Login audit (15.3.1) -----------------------------------------------


def test_login_audit_recorded(monkeypatch):
    audit_calls: list[dict] = []
    monkeypatch.setattr(
        "api.crm.write_audit_log",
        lambda **kwargs: audit_calls.append(kwargs) or "log-3",
    )
    login_as(ADMIN)
    response = client.post("/api/crm/audit/login")
    assert response.status_code == 200
    assert audit_calls[0]["action_type"] == "LOGIN"
    assert audit_calls[0]["actor_id"] == "admin-1"


# --- Property delete (15.3.1) -------------------------------------------


def test_admin_deletes_property(monkeypatch):
    audit_calls: list[dict] = []
    listing = {"property_id": "prop-1", "tenant_id": "acme", "title": "Villa"}
    monkeypatch.setattr("api.crm.get_property", lambda pid: listing)
    monkeypatch.setattr("api.crm.delete_property", lambda pid: True)
    monkeypatch.setattr(
        "api.crm.write_audit_log",
        lambda **kwargs: audit_calls.append(kwargs) or "log-4",
    )
    login_as(ADMIN)
    response = client.delete("/api/crm/properties/prop-1")
    assert response.status_code == 200
    assert audit_calls[0]["action_type"] == "PROPERTY_DELETE"


def test_agent_cannot_delete_property(monkeypatch):
    monkeypatch.setattr(
        "api.crm.get_property",
        lambda pid: {"property_id": pid, "tenant_id": "acme"},
    )
    login_as(AGENT)
    response = client.delete("/api/crm/properties/prop-1")
    assert response.status_code == 403


# --- Audit log query (15.3.4) -------------------------------------------


def test_admin_queries_audit_logs(monkeypatch):
    sample = [
        {
            "log_id": "l1",
            "tenant_id": "acme",
            "actor_id": "admin-1",
            "action_type": "LOGIN",
            "result": "ALLOWED",
            "timestamp": "2026-01-01T00:00:00+00:00",
        }
    ]
    monkeypatch.setattr("api.crm.query_audit_logs", lambda **kwargs: sample)
    monkeypatch.setattr("api.crm.write_audit_log", lambda **kwargs: "log-5")
    login_as(ADMIN)
    response = client.get("/api/crm/audit-logs?action_type=LOGIN")
    assert response.status_code == 200
    assert len(response.json()["entries"]) == 1


def test_agent_cannot_query_audit_logs(monkeypatch):
    login_as(AGENT)
    response = client.get("/api/crm/audit-logs")
    assert response.status_code == 403


# --- Data export (15.3.1) -----------------------------------------------


def test_admin_export_leads(monkeypatch):
    audit_calls: list[dict] = []
    monkeypatch.setattr(
        "api.crm.collect_export_payload",
        lambda tenant_id, datasets: {
            "leads": [{"lead_id": "l1", "contact_info.name": "Jane", "tenant_id": tenant_id}]
        },
    )
    monkeypatch.setattr(
        "api.crm.write_audit_log",
        lambda **kwargs: audit_calls.append(kwargs) or "log-6",
    )
    login_as(ADMIN)
    response = client.post("/api/crm/export/leads")
    assert response.status_code == 200
    assert "text/csv" in response.headers["content-type"]
    assert "lead_id" in response.text
    assert "contact_info.name" in response.text
    assert audit_calls[0]["action_type"] == "DATA_EXPORT"


def test_agent_cannot_export_leads(monkeypatch):
    login_as(AGENT)
    response = client.post("/api/crm/export/leads")
    assert response.status_code == 403
