"""Agent-send endpoint tests — FTLD 6.3.3 + SAD access boundaries."""

import pytest
from fastapi.testclient import TestClient

from api.deps import AuthedUser, get_current_user
from main import app

client = TestClient(app)

LEAD = {
    "lead_id": "lead-1",
    "tenant_id": "acme",
    "phone_number": "15551234567",
    "assigned_agent_id": "agent-1",
    "is_ai_paused": True,
}

ADMIN = AuthedUser(uid="admin-1", tenant_id="acme", role="Admin")
ASSIGNED_AGENT = AuthedUser(uid="agent-1", tenant_id="acme", role="Agent")
OTHER_AGENT = AuthedUser(uid="agent-2", tenant_id="acme", role="Agent")
OTHER_TENANT_ADMIN = AuthedUser(uid="admin-9", tenant_id="globex", role="Admin")


@pytest.fixture(autouse=True)
def clean_overrides():
    yield
    app.dependency_overrides.clear()


def login_as(user: AuthedUser) -> None:
    app.dependency_overrides[get_current_user] = lambda: user


def patch_services(monkeypatch, *, lead=LEAD, wa_id="wamid.SENT", stored="msg-1"):
    calls = {"sent": [], "stored": [], "lead_updates": []}
    monkeypatch.setattr("api.crm.get_lead", lambda lead_id: lead)
    monkeypatch.setattr(
        "api.crm.update_lead_fields",
        lambda lead_id, updates: calls["lead_updates"].append((lead_id, updates)),
    )

    def fake_send(*, to, body):
        calls["sent"].append({"to": to, "body": body})
        return wa_id

    def fake_store(**kwargs):
        calls["stored"].append(kwargs)
        return stored

    monkeypatch.setattr("api.crm.send_text_message", fake_send)
    monkeypatch.setattr("api.crm.store_message", fake_store)
    return calls


def post_message(text="Hello from your agent"):
    return client.post("/api/crm/leads/lead-1/messages", json={"text": text})


# --- Authentication ----------------------------------------------------


def test_missing_token_rejected():
    response = post_message()
    assert response.status_code == 401


# --- Authorization boundaries ------------------------------------------


def test_admin_can_message_any_tenant_lead(monkeypatch):
    calls = patch_services(monkeypatch)
    login_as(ADMIN)
    response = post_message()
    assert response.status_code == 200
    assert calls["sent"] == [{"to": "15551234567", "body": "Hello from your agent"}]


def test_assigned_agent_can_message(monkeypatch):
    patch_services(monkeypatch)
    login_as(ASSIGNED_AGENT)
    assert post_message().status_code == 200


def test_unassigned_agent_forbidden(monkeypatch):
    calls = patch_services(monkeypatch)
    login_as(OTHER_AGENT)
    response = post_message()
    assert response.status_code == 403
    assert calls["sent"] == []


def test_cross_tenant_answers_not_found(monkeypatch):
    calls = patch_services(monkeypatch)
    login_as(OTHER_TENANT_ADMIN)
    response = post_message()
    assert response.status_code == 404
    assert calls["sent"] == []


def test_deleted_lead_answers_not_found(monkeypatch):
    patch_services(monkeypatch, lead=None)
    login_as(ADMIN)
    assert post_message().status_code == 404


# --- Delivery behavior --------------------------------------------------


def test_meta_failure_surfaces_502_and_stores_nothing(monkeypatch):
    calls = patch_services(monkeypatch, wa_id=None)
    login_as(ADMIN)
    response = post_message()
    assert response.status_code == 502
    assert calls["stored"] == []


def test_success_stores_agent_transcript_entry(monkeypatch):
    calls = patch_services(monkeypatch)
    login_as(ADMIN)
    response = post_message()
    assert response.status_code == 200
    assert response.json() == {"message_id": "msg-1", "wa_message_id": "wamid.SENT"}
    stored = calls["stored"][0]
    assert stored["sender"] == "agent"
    assert stored["direction"] == "outbound"
    assert stored["body"] == "Hello from your agent"
    assert stored["tenant_id"] == "acme"
    # A manual human interaction restarts the inactivity clock and
    # halts the automated follow-up sequence (FTLD 9.3.1/9.3.3).
    lead_id, updates = calls["lead_updates"][0]
    assert lead_id == "lead-1"
    assert updates["follow_up_stage"] == 0
    assert "last_contact_at" in updates


def test_empty_text_rejected(monkeypatch):
    patch_services(monkeypatch)
    login_as(ADMIN)
    response = post_message(text="")
    assert response.status_code == 422
