"""Team management endpoint tests — FTLD Ticket 12."""

import pytest
from fastapi.testclient import TestClient

from api.deps import AuthedUser, get_current_user
from main import app

client = TestClient(app)

ADMIN = AuthedUser(uid="admin-1", tenant_id="acme", role="Admin")
AGENT = AuthedUser(uid="agent-1", tenant_id="acme", role="Agent")

LEAD = {
    "lead_id": "lead-1",
    "tenant_id": "acme",
    "assigned_agent_id": None,
    "phone_number": "15551234567",
}

AGENT_PROFILE = {
    "user_id": "agent-1",
    "tenant_id": "acme",
    "role": "Agent",
    "email": "agent@acme.com",
    "is_active": True,
}


@pytest.fixture(autouse=True)
def clean_overrides(monkeypatch):
    monkeypatch.setattr("api.crm.write_audit_log", lambda **kwargs: "log-1")
    monkeypatch.setattr("api.crm.get_tenant", lambda tid: {"tenant_id": tid, "currency": "USD"})
    yield
    app.dependency_overrides.clear()


def login_as(user: AuthedUser) -> None:
    app.dependency_overrides[get_current_user] = lambda: user


def test_admin_invites_agent(monkeypatch):
    monkeypatch.setattr(
        "api.crm.create_user_record",
        lambda **kwargs: ("agent-99", "https://reset.example/link"),
    )
    login_as(ADMIN)
    response = client.post(
        "/api/crm/agents/invite",
        json={"email": "newagent@acme.com"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["user_id"] == "agent-99"
    assert body["password_reset_link"] == "https://reset.example/link"


def test_agent_cannot_invite():
    login_as(AGENT)
    response = client.post(
        "/api/crm/agents/invite",
        json={"email": "newagent@acme.com"},
    )
    assert response.status_code == 403


def test_admin_lists_team_metrics(monkeypatch):
    monkeypatch.setattr(
        "api.crm.list_tenant_agents",
        lambda tid: [AGENT_PROFILE],
    )
    monkeypatch.setattr(
        "api.crm.list_leads_for_tenant",
        lambda tid: [{"assigned_agent_id": "agent-1"}],
    )
    monkeypatch.setattr(
        "api.crm.list_meetings_for_tenant",
        lambda tid: [{"assigned_agent_id": "agent-1", "status": "Booked"}],
    )
    monkeypatch.setattr(
        "api.crm.list_deals_for_tenant",
        lambda tid: [{"assigned_agent_id": "agent-1", "net_profit": 1200}],
    )

    login_as(ADMIN)
    response = client.get("/api/crm/agents")
    assert response.status_code == 200
    agent = response.json()["agents"][0]
    assert agent["assigned_leads"] == 1
    assert agent["meetings_booked"] == 1
    assert agent["deals_closed"] == 1
    assert agent["revenue_generated"] == 1200


def test_admin_assigns_lead(monkeypatch):
    updates = []
    monkeypatch.setattr("api.crm.get_lead", lambda lid: LEAD)
    monkeypatch.setattr("api.crm.get_user_profile", lambda uid: AGENT_PROFILE)
    monkeypatch.setattr(
        "api.crm.update_lead_fields",
        lambda lid, fields: updates.append((lid, fields)),
    )

    login_as(ADMIN)
    response = client.patch(
        "/api/crm/leads/lead-1/assignment",
        json={"assigned_agent_id": "agent-1"},
    )
    assert response.status_code == 200
    assert updates == [("lead-1", {"assigned_agent_id": "agent-1"})]


def test_assign_rejects_foreign_agent(monkeypatch):
    monkeypatch.setattr("api.crm.get_lead", lambda lid: LEAD)
    monkeypatch.setattr(
        "api.crm.get_user_profile",
        lambda uid: {"user_id": uid, "tenant_id": "other", "role": "Agent", "is_active": True},
    )
    login_as(ADMIN)
    response = client.patch(
        "/api/crm/leads/lead-1/assignment",
        json={"assigned_agent_id": "agent-9"},
    )
    assert response.status_code == 422


def test_agent_cannot_assign_leads():
    login_as(AGENT)
    response = client.patch(
        "/api/crm/leads/lead-1/assignment",
        json={"assigned_agent_id": "agent-1"},
    )
    assert response.status_code == 403
