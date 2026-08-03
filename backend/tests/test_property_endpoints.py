"""Property CRM endpoint tests — FTLD 5.3.1 + access boundaries."""

import pytest
from fastapi.testclient import TestClient

from api.deps import AuthedUser, get_current_user
from main import app

client = TestClient(app)

ADMIN = AuthedUser(uid="admin-1", tenant_id="acme", role="Admin")
AGENT = AuthedUser(uid="agent-1", tenant_id="acme", role="Agent")
OTHER_TENANT_ADMIN = AuthedUser(uid="admin-9", tenant_id="globex", role="Admin")

VALID_BODY = {
    "title": "Sunny 3BR",
    "price": 750_000,
    "location": "Austin",
    "type": "House",
    "minimum_acceptable_price": 700_000,
}


@pytest.fixture(autouse=True)
def clean_overrides(monkeypatch):
    monkeypatch.setattr(
        "api.crm.write_audit_log",
        lambda **kwargs: "mock-log-id",
    )
    yield
    app.dependency_overrides.clear()


def login_as(user: AuthedUser) -> None:
    app.dependency_overrides[get_current_user] = lambda: user


def patch_services(monkeypatch, *, embedding=None, listing=None):
    calls = {"created": [], "status": []}
    monkeypatch.setattr("api.crm.embed_text", lambda text: embedding)
    monkeypatch.setattr("api.crm.get_property", lambda pid: listing)

    def fake_create(**kwargs):
        calls["created"].append(kwargs)
        return "prop-1"

    def fake_status(pid, status):
        calls["status"].append((pid, status))

    monkeypatch.setattr("api.crm.create_property", fake_create)
    monkeypatch.setattr("api.crm.set_property_status", fake_status)
    return calls


# --- Create ---------------------------------------------------------------


def test_admin_creates_property(monkeypatch):
    calls = patch_services(monkeypatch, embedding=[0.1, 0.2])
    login_as(ADMIN)
    response = client.post("/api/crm/properties", json=VALID_BODY)
    assert response.status_code == 200
    assert response.json() == {"property_id": "prop-1"}
    created = calls["created"][0]
    assert created["tenant_id"] == "acme"
    assert created["minimum_acceptable_price"] == 700_000
    assert created["embedding"] == [0.1, 0.2]


def test_agent_cannot_create_property(monkeypatch):
    calls = patch_services(monkeypatch)
    login_as(AGENT)
    response = client.post("/api/crm/properties", json=VALID_BODY)
    assert response.status_code == 403
    assert calls["created"] == []


def test_unauthenticated_create_rejected():
    assert client.post("/api/crm/properties", json=VALID_BODY).status_code == 401


def test_min_price_above_listing_price_rejected(monkeypatch):
    patch_services(monkeypatch)
    login_as(ADMIN)
    body = dict(VALID_BODY, minimum_acceptable_price=800_000)
    assert client.post("/api/crm/properties", json=body).status_code == 422


def test_invalid_type_rejected(monkeypatch):
    patch_services(monkeypatch)
    login_as(ADMIN)
    body = dict(VALID_BODY, type="Castle")
    assert client.post("/api/crm/properties", json=body).status_code == 422


def test_create_succeeds_without_embedding(monkeypatch):
    """AI provider unconfigured -> listing still saves (embedding None)."""
    calls = patch_services(monkeypatch, embedding=None)
    login_as(ADMIN)
    assert client.post("/api/crm/properties", json=VALID_BODY).status_code == 200
    assert calls["created"][0]["embedding"] is None


def test_response_never_echoes_minimum_price(monkeypatch):
    patch_services(monkeypatch)
    login_as(ADMIN)
    response = client.post("/api/crm/properties", json=VALID_BODY)
    assert "minimum_acceptable_price" not in response.text


# --- Status ----------------------------------------------------------------


def test_admin_marks_property_sold(monkeypatch):
    calls = patch_services(
        monkeypatch, listing={"property_id": "prop-1", "tenant_id": "acme"}
    )
    login_as(ADMIN)
    response = client.patch(
        "/api/crm/properties/prop-1/status", json={"status": "Sold"}
    )
    assert response.status_code == 200
    assert calls["status"] == [("prop-1", "Sold")]


def test_cross_tenant_status_change_answers_not_found(monkeypatch):
    calls = patch_services(
        monkeypatch, listing={"property_id": "prop-1", "tenant_id": "acme"}
    )
    login_as(OTHER_TENANT_ADMIN)
    response = client.patch(
        "/api/crm/properties/prop-1/status", json={"status": "Sold"}
    )
    assert response.status_code == 404
    assert calls["status"] == []


def test_agent_cannot_change_status(monkeypatch):
    calls = patch_services(
        monkeypatch, listing={"property_id": "prop-1", "tenant_id": "acme"}
    )
    login_as(AGENT)
    response = client.patch(
        "/api/crm/properties/prop-1/status", json={"status": "Sold"}
    )
    assert response.status_code == 403
    assert calls["status"] == []


def test_invalid_status_rejected(monkeypatch):
    patch_services(
        monkeypatch, listing={"property_id": "prop-1", "tenant_id": "acme"}
    )
    login_as(ADMIN)
    response = client.patch(
        "/api/crm/properties/prop-1/status", json={"status": "Pending"}
    )
    assert response.status_code == 422
