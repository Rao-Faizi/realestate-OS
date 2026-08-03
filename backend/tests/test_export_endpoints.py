"""Export endpoint tests — FTLD Ticket 14."""

import pytest
from fastapi.testclient import TestClient

from api.deps import AuthedUser, get_current_user
from main import app

client = TestClient(app)

ADMIN = AuthedUser(uid="admin-1", tenant_id="acme", role="Admin")
AGENT = AuthedUser(uid="agent-1", tenant_id="acme", role="Agent")


@pytest.fixture(autouse=True)
def clean_overrides(monkeypatch):
    monkeypatch.setattr("api.crm.write_audit_log", lambda **kwargs: "log-1")
    monkeypatch.setattr(
        "api.crm.collect_export_payload",
        lambda tenant_id, datasets: {
            name: [{"lead_id": "l1", "contact_info.name": "Jane"}]
            if name == "leads"
            else [{"property_id": "p1", "title": "Loft"}]
            if name == "properties"
            else [{"deal_id": "d1", "net_profit": 1000}]
            for name in datasets
        },
    )
    yield
    app.dependency_overrides.clear()


def login_as(user: AuthedUser) -> None:
    app.dependency_overrides[get_current_user] = lambda: user


def test_admin_export_json():
    login_as(ADMIN)
    response = client.post(
        "/api/crm/export",
        json={"datasets": ["leads", "deals"], "format": "json"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["tenant_id"] == "acme"
    assert "leads" in body["datasets"]
    assert body["datasets"]["leads"][0]["contact_info.name"] == "Jane"


def test_admin_export_multi_dataset_zip():
    login_as(ADMIN)
    response = client.post(
        "/api/crm/export",
        json={"datasets": ["leads", "properties"], "format": "csv"},
    )
    assert response.status_code == 200
    assert response.headers["content-type"] == "application/zip"


def test_legacy_leads_export_still_works():
    login_as(ADMIN)
    response = client.post("/api/crm/export/leads")
    assert response.status_code == 200
    assert "text/csv" in response.headers["content-type"]
    assert "contact_info.name" in response.text


def test_agent_cannot_export():
    login_as(AGENT)
    response = client.post(
        "/api/crm/export",
        json={"datasets": ["leads"], "format": "csv"},
    )
    assert response.status_code == 403
