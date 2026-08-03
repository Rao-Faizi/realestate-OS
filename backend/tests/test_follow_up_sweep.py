"""Sweep + tasks endpoint tests — FTLD 9.2 orchestration behavior."""

from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from core.config import Settings, get_settings
from main import app
from services.follow_up.sweep import run_follow_up_sweep

client = TestClient(app)

NOW = datetime(2026, 7, 4, 12, 0, tzinfo=timezone.utc)
CRON_SECRET = "test-cron-secret"


def make_lead(lead_id: str, *, quiet_hours: float, stage: int = 0, **overrides) -> dict:
    lead = {
        "lead_id": lead_id,
        "tenant_id": "acme",
        "phone_number": "15551234567",
        "is_active": True,
        "is_ai_paused": False,
        "pipeline_status": "Qualified",
        "follow_up_stage": stage,
        "last_contact_at": NOW - timedelta(hours=quiet_hours),
        "contact_info": {"name": "Jane", "city": "Austin"},
        "intent": "Buy",
    }
    lead.update(overrides)
    return lead


@pytest.fixture(autouse=True)
def clean_overrides():
    yield
    app.dependency_overrides.clear()


@pytest.fixture
def sweep_env(monkeypatch):
    """Patch every sweep effect; returns the recorded calls."""
    calls = {"sent": [], "stored": [], "updated": [], "candidates": []}
    settings = Settings(_env_file=None, cron_secret=CRON_SECRET)

    monkeypatch.setattr("services.follow_up.sweep.get_settings", lambda: settings)
    monkeypatch.setattr(
        "services.follow_up.sweep.fetch_follow_up_candidates",
        lambda cutoff: calls["candidates"],
    )
    monkeypatch.setattr(
        "services.follow_up.sweep.get_tenant",
        lambda tenant_id: {"tenant_id": tenant_id, "company_name": "Acme", "currency": "USD"},
    )
    monkeypatch.setattr(
        "services.follow_up.sweep.generate_follow_up",
        lambda tenant, lead, stage: f"follow-up-{stage}",
    )

    def fake_send(*, to, body):
        calls["sent"].append({"to": to, "body": body})
        return "wamid.FOLLOWUP"

    def fake_store(**kwargs):
        calls["stored"].append(kwargs)
        return "msg-1"

    monkeypatch.setattr("services.follow_up.sweep.send_text_message", fake_send)
    monkeypatch.setattr("services.follow_up.sweep.store_message", fake_store)
    monkeypatch.setattr(
        "services.follow_up.sweep.update_lead_fields",
        lambda lead_id, updates: calls["updated"].append((lead_id, updates)),
    )
    return calls


# --- Sweep behavior ---------------------------------------------------------


def test_due_lead_gets_follow_up_and_stage_bump(sweep_env):
    sweep_env["candidates"].append(make_lead("lead-1", quiet_hours=25))
    result = run_follow_up_sweep(now=NOW)

    assert result.sent == 1
    assert sweep_env["sent"] == [{"to": "15551234567", "body": "follow-up-0"}]
    stored = sweep_env["stored"][0]
    assert stored["sender"] == "ai"
    assert stored["direction"] == "outbound"
    lead_id, updates = sweep_env["updated"][0]
    assert lead_id == "lead-1"
    assert updates["follow_up_stage"] == 1
    # The inactivity anchor must NOT move on a follow-up send.
    assert "last_contact_at" not in updates


def test_not_yet_due_lead_skipped(sweep_env):
    sweep_env["candidates"].append(make_lead("lead-1", quiet_hours=48, stage=1))
    result = run_follow_up_sweep(now=NOW)
    assert result.sent == 0
    assert result.skipped == 1
    assert sweep_env["sent"] == []


def test_delivery_failure_does_not_bump_stage(sweep_env, monkeypatch):
    sweep_env["candidates"].append(make_lead("lead-1", quiet_hours=25))
    monkeypatch.setattr(
        "services.follow_up.sweep.send_text_message", lambda *, to, body: None
    )
    result = run_follow_up_sweep(now=NOW)
    assert result.failed == 1
    assert sweep_env["updated"] == []
    assert sweep_env["stored"] == []


def test_mixed_batch_counts(sweep_env):
    sweep_env["candidates"].extend(
        [
            make_lead("due-1", quiet_hours=25),
            make_lead("due-2", quiet_hours=170, stage=2),
            make_lead("finished", quiet_hours=500, stage=3),
            make_lead("paused", quiet_hours=100, is_ai_paused=True),
        ]
    )
    result = run_follow_up_sweep(now=NOW)
    assert result.examined == 4
    assert result.sent == 2
    assert result.skipped == 2


# --- Endpoint authentication -------------------------------------------------


def override_settings(**kwargs) -> None:
    values = {"cron_secret": CRON_SECRET, **kwargs}
    app.dependency_overrides[get_settings] = lambda: Settings(_env_file=None, **values)


def test_endpoint_requires_secret(monkeypatch):
    override_settings()
    response = client.post("/api/tasks/follow-ups")
    assert response.status_code == 401


def test_endpoint_rejects_wrong_secret(monkeypatch):
    override_settings()
    response = client.post(
        "/api/tasks/follow-ups", headers={"X-Cron-Secret": "wrong"}
    )
    assert response.status_code == 401


def test_endpoint_unconfigured_secret_refuses(monkeypatch):
    override_settings(cron_secret="")
    response = client.post(
        "/api/tasks/follow-ups", headers={"X-Cron-Secret": "anything"}
    )
    assert response.status_code == 503


def test_endpoint_runs_sweep_with_valid_secret(monkeypatch):
    override_settings()
    monkeypatch.setattr(
        "api.tasks.run_follow_up_sweep",
        lambda: type(
            "R", (), {"examined": 5, "sent": 2, "skipped": 3, "failed": 0}
        )(),
    )
    response = client.post(
        "/api/tasks/follow-ups", headers={"X-Cron-Secret": CRON_SECRET}
    )
    assert response.status_code == 200
    assert response.json() == {"examined": 5, "sent": 2, "skipped": 3, "failed": 0}
