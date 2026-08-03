"""Follow-up policy tests — FTLD 9.3.1 / 9.3.3 timing and eligibility."""

from datetime import datetime, timedelta, timezone

from services.follow_up.policy import (
    build_template_follow_up,
    is_eligible,
    next_due_stage,
)

NOW = datetime(2026, 7, 4, 12, 0, tzinfo=timezone.utc)
INTERVALS = [24.0, 72.0, 168.0]  # 24h, 3d, 7d


def make_lead(*, quiet_hours: float, stage: int = 0, **overrides) -> dict:
    lead = {
        "lead_id": "lead-1",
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


def due(lead: dict) -> int | None:
    return next_due_stage(lead, now=NOW, intervals_hours=INTERVALS)


# --- 9.3.1: elapsed-time ladder -------------------------------------------


def test_not_due_before_24_hours():
    assert due(make_lead(quiet_hours=23.9)) is None


def test_first_follow_up_due_at_24_hours():
    assert due(make_lead(quiet_hours=24)) == 0


def test_second_follow_up_waits_for_72_hours():
    # One follow-up already sent; still inside the 3-day mark.
    assert due(make_lead(quiet_hours=48, stage=1)) is None
    assert due(make_lead(quiet_hours=72, stage=1)) == 1


def test_third_follow_up_waits_for_168_hours():
    assert due(make_lead(quiet_hours=100, stage=2)) is None
    assert due(make_lead(quiet_hours=168, stage=2)) == 2


def test_sequence_ends_after_three_follow_ups():
    assert due(make_lead(quiet_hours=500, stage=3)) is None


def test_naive_timestamp_treated_as_utc():
    lead = make_lead(quiet_hours=25)
    lead["last_contact_at"] = lead["last_contact_at"].replace(tzinfo=None)
    assert due(lead) == 0


# --- 9.3.3: reset semantics -------------------------------------------------


def test_reset_stage_restarts_ladder():
    # Lead replied (stage reset to 0), then went quiet again for 24h.
    assert due(make_lead(quiet_hours=24, stage=0)) == 0


# --- Eligibility (FTLD 9.2) --------------------------------------------------


def test_inactive_identity_never_contacted():
    assert due(make_lead(quiet_hours=100, is_active=False)) is None


def test_paused_lead_never_contacted():
    assert due(make_lead(quiet_hours=100, is_ai_paused=True)) is None


def test_closed_pipeline_never_contacted():
    assert due(make_lead(quiet_hours=100, pipeline_status="Closed")) is None


def test_missing_last_contact_never_contacted():
    assert is_eligible(make_lead(quiet_hours=100, last_contact_at=None)) is False


# --- Template fallback (9.3.2 context reference) -----------------------------


def test_template_references_name_city_and_intent():
    text = build_template_follow_up(make_lead(quiet_hours=24), stage=0)
    assert "Jane" in text
    assert "Austin" in text
    assert "property" in text.lower()


def test_template_works_with_empty_profile():
    lead = make_lead(quiet_hours=24, contact_info={}, intent=None)
    for stage in (0, 1, 2):
        text = build_template_follow_up(lead, stage)
        assert len(text) > 20


def test_final_template_signals_last_check_in():
    text = build_template_follow_up(make_lead(quiet_hours=24), stage=2)
    assert "last" in text.lower()
