"""Webhook endpoint tests — FTLD 2.3.1 (hub.challenge) and signature gating.

Uses FastAPI dependency overrides so no Firebase project or Meta app
is needed. The inbound handler is monkeypatched to capture routed
messages instead of touching Firestore.
"""

import hashlib
import hmac
import json

import pytest
from fastapi.testclient import TestClient

from core.config import Settings, get_settings
from main import app
from tests.test_parser import make_text_payload

VERIFY_TOKEN = "unit-test-verify-token"
APP_SECRET = "unit-test-app-secret"


def override_settings(**kwargs) -> None:
    values = {
        "environment": "development",
        "whatsapp_webhook_verify_token": VERIFY_TOKEN,
        "meta_app_secret": APP_SECRET,
        **kwargs,
    }
    app.dependency_overrides[get_settings] = lambda: Settings(_env_file=None, **values)


@pytest.fixture(autouse=True)
def reset_overrides():
    override_settings()
    yield
    app.dependency_overrides.clear()


client = TestClient(app)


def sign(body: bytes) -> str:
    return "sha256=" + hmac.new(APP_SECRET.encode(), body, hashlib.sha256).hexdigest()


# --- GET verification (hub.challenge) --------------------------------


def test_hub_challenge_echoed_for_valid_token():
    response = client.get(
        "/api/webhooks/whatsapp",
        params={
            "hub.mode": "subscribe",
            "hub.verify_token": VERIFY_TOKEN,
            "hub.challenge": "challenge-12345",
        },
    )
    assert response.status_code == 200
    assert response.text == "challenge-12345"


def test_wrong_verify_token_rejected():
    response = client.get(
        "/api/webhooks/whatsapp",
        params={
            "hub.mode": "subscribe",
            "hub.verify_token": "wrong-token",
            "hub.challenge": "challenge-12345",
        },
    )
    assert response.status_code == 403


def test_unconfigured_verify_token_rejects_all():
    override_settings(whatsapp_webhook_verify_token="")
    response = client.get(
        "/api/webhooks/whatsapp",
        params={
            "hub.mode": "subscribe",
            "hub.verify_token": "",
            "hub.challenge": "x",
        },
    )
    assert response.status_code == 403


# --- POST receiver ----------------------------------------------------


def test_signed_message_accepted_and_routed(monkeypatch):
    routed = []
    monkeypatch.setattr(
        "api.webhooks.handle_inbound_message", lambda msg: routed.append(msg)
    )

    body = json.dumps(make_text_payload()).encode()
    response = client.post(
        "/api/webhooks/whatsapp",
        content=body,
        headers={
            "X-Hub-Signature-256": sign(body),
            "Content-Type": "application/json",
        },
    )
    assert response.status_code == 200
    assert response.json() == {"status": "received"}
    assert len(routed) == 1
    assert routed[0].phone_number == "15551234567"
    assert routed[0].text_body == "I want to buy a 3-bed house"


def test_invalid_signature_rejected():
    body = json.dumps(make_text_payload()).encode()
    response = client.post(
        "/api/webhooks/whatsapp",
        content=body,
        headers={
            "X-Hub-Signature-256": "sha256=deadbeef",
            "Content-Type": "application/json",
        },
    )
    assert response.status_code == 403


def test_missing_signature_rejected_when_secret_configured():
    body = json.dumps(make_text_payload()).encode()
    response = client.post(
        "/api/webhooks/whatsapp",
        content=body,
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 403


def test_unsigned_webhook_rejected_in_production():
    override_settings(meta_app_secret="", environment="production")
    body = json.dumps(make_text_payload()).encode()
    response = client.post(
        "/api/webhooks/whatsapp",
        content=body,
        headers={"Content-Type": "application/json"},
    )
    assert response.status_code == 403


def test_invalid_json_ignored_gracefully(monkeypatch):
    monkeypatch.setattr(
        "api.webhooks.handle_inbound_message",
        lambda msg: pytest.fail("must not be called"),
    )
    body = b"this is not json"
    response = client.post(
        "/api/webhooks/whatsapp",
        content=body,
        headers={
            "X-Hub-Signature-256": sign(body),
            "Content-Type": "application/json",
        },
    )
    assert response.status_code == 200
    assert response.json() == {"status": "ignored"}


def test_status_receipt_returns_200_without_routing(monkeypatch):
    routed = []
    monkeypatch.setattr(
        "api.webhooks.handle_inbound_message", lambda msg: routed.append(msg)
    )
    payload = {
        "object": "whatsapp_business_account",
        "entry": [
            {
                "changes": [
                    {
                        "field": "messages",
                        "value": {
                            "metadata": {"phone_number_id": "phone-id-1"},
                            "statuses": [{"id": "wamid.X", "status": "read"}],
                        },
                    }
                ]
            }
        ],
    }
    body = json.dumps(payload).encode()
    response = client.post(
        "/api/webhooks/whatsapp",
        content=body,
        headers={
            "X-Hub-Signature-256": sign(body),
            "Content-Type": "application/json",
        },
    )
    assert response.status_code == 200
    assert routed == []
