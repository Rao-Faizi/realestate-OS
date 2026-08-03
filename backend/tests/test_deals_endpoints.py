"""Deal CRM endpoint tests — FTLD Ticket 11."""

import pytest
from fastapi.testclient import TestClient

from api.deps import AuthedUser, get_current_user
from main import app

client = TestClient(app)

ADMIN = AuthedUser(uid="admin-1", tenant_id="acme", role="Admin")
AGENT = AuthedUser(uid="agent-1", tenant_id="acme", role="Agent")

CLOSED_LEAD = {
    "lead_id": "lead-1",
    "tenant_id": "acme",
    "phone_number": "15551234567",
    "pipeline_status": "Closed",
    "contact_info": {"name": "Jane Buyer"},
    "assigned_agent_id": "agent-1",
}

QUALIFIED_LEAD = {**CLOSED_LEAD, "pipeline_status": "Qualified"}


@pytest.fixture(autouse=True)
def clean_overrides(monkeypatch):
    monkeypatch.setattr("api.crm.write_audit_log", lambda **kwargs: "log-1")
    monkeypatch.setattr(
        "api.crm.get_tenant", lambda tid: {"tenant_id": tid, "currency": "USD"}
    )
    yield
    app.dependency_overrides.clear()


def login_as(user: AuthedUser) -> None:
    app.dependency_overrides[get_current_user] = lambda: user


def test_admin_converts_closed_lead(monkeypatch):
    calls = {"created": [], "updates": []}
    monkeypatch.setattr("api.crm.get_lead", lambda lid: CLOSED_LEAD)
    monkeypatch.setattr("api.crm.get_deal_by_lead", lambda lid: None)

    def fake_create(**kwargs):
        calls["created"].append(kwargs)
        return "deal-1"

    monkeypatch.setattr(
        "api.crm.update_lead_fields",
        lambda lid, updates: calls["updates"].append((lid, updates)),
    )
    monkeypatch.setattr("api.crm.create_deal", fake_create)

    login_as(ADMIN)
    response = client.post(
        "/api/crm/deals",
        json={
            "lead_id": "lead-1",
            "final_sale_value": 800_000,
            "commission_percent": 3,
            "expenses": 2000,
        },
    )
    assert response.status_code == 200
    assert response.json()["deal_id"] == "deal-1"
    assert calls["created"][0]["currency"] == "USD"
    assert calls["updates"] == [("lead-1", {"deal_id": "deal-1", "closed_outcome": "Won"})]


def test_non_closed_lead_rejected(monkeypatch):
    monkeypatch.setattr("api.crm.get_lead", lambda lid: QUALIFIED_LEAD)
    login_as(ADMIN)
    response = client.post(
        "/api/crm/deals",
        json={
            "lead_id": "lead-1",
            "final_sale_value": 800_000,
            "commission_percent": 3,
            "expenses": 0,
        },
    )
    assert response.status_code == 422


def test_duplicate_deal_rejected(monkeypatch):
    monkeypatch.setattr("api.crm.get_lead", lambda lid: CLOSED_LEAD)
    monkeypatch.setattr("api.crm.get_deal_by_lead", lambda lid: {"deal_id": "existing"})
    login_as(ADMIN)
    response = client.post(
        "/api/crm/deals",
        json={
            "lead_id": "lead-1",
            "final_sale_value": 800_000,
            "commission_percent": 3,
            "expenses": 0,
        },
    )
    assert response.status_code == 409


def test_agent_cannot_create_deal():
    login_as(AGENT)
    response = client.post(
        "/api/crm/deals",
        json={
            "lead_id": "lead-1",
            "final_sale_value": 800_000,
            "commission_percent": 3,
            "expenses": 0,
        },
    )
    assert response.status_code == 403


def test_deal_summary_monthly(monkeypatch):
    from datetime import datetime, timezone

    monkeypatch.setattr(
        "api.crm.list_deals_for_tenant",
        lambda tid: [
            {
                "commission_amount": 30_000,
                "net_profit": 25_000,
                "final_sale_value": 1_000_000,
                "closed_at": datetime(2026, 3, 15, tzinfo=timezone.utc),
            },
            {
                "commission_amount": 10_000,
                "net_profit": 9_000,
                "final_sale_value": 400_000,
                "closed_at": datetime(2026, 3, 20, tzinfo=timezone.utc),
            },
        ],
    )
    login_as(ADMIN)
    response = client.get("/api/crm/deals/summary?period=monthly")
    assert response.status_code == 200
    body = response.json()
    assert body["total_commission"] == 40_000
    assert body["total_net_profit"] == 34_000
    assert body["currency"] == "USD"
    assert body["periods"][0]["period"] == "2026-03"
    assert body["periods"][0]["deal_count"] == 2
