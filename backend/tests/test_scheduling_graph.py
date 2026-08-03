"""Scheduling node tests — FTLD 7.3.2 / 7.3.3 / 7.3.4 graph flows.

Fake scheduler effects verify: offer flow persists offered_slots,
a picked slot books a meeting and moves the pipeline, and a lost
booking race re-offers fresh slots.
"""

from datetime import datetime, timezone

import pytest

from core import config
from services.ai_engine.graph import EngineDeps, build_graph
from services.ai_engine.schemas import LeadExtraction

SLOT_1 = datetime(2026, 7, 6, 19, 0, tzinfo=timezone.utc)  # Mon 2pm Chicago
SLOT_2 = datetime(2026, 7, 7, 14, 0, tzinfo=timezone.utc)


@pytest.fixture(autouse=True)
def default_thresholds(monkeypatch):
    settings = config.Settings(_env_file=None)
    monkeypatch.setattr(
        "services.ai_engine.classification.get_settings", lambda: settings
    )


def make_lead(**overrides) -> dict:
    lead = {
        "lead_id": "lead-1",
        "tenant_id": "acme",
        "phone_number": "15551234567",
        "is_active": True,
        "assigned_agent_id": "agent-1",
        "contact_info": {"name": "Jane", "phone": "15551234567", "city": "Austin"},
        "intent": "Buy",
        "budget": 500_000,
        "classification": "Hot",
        "pipeline_status": "Qualified",
    }
    lead.update(overrides)
    return lead


def make_tenant() -> dict:
    return {
        "tenant_id": "acme",
        "company_name": "Acme Realty",
        "currency": "USD",
        "timezone": "America/Chicago",
    }


class FakeScheduler:
    def __init__(self, *, slots=None, booking_succeeds=True):
        self.slots = slots if slots is not None else [SLOT_1, SLOT_2]
        self.booking_succeeds = booking_succeeds
        self.bookings: list[dict] = []
        self.updates: list[tuple[str, dict]] = []

    def compute_slots(self, tenant: dict):
        return self.slots

    def book_slot(self, **kwargs):
        self.bookings.append(kwargs)
        return "meeting-1" if self.booking_succeeds else None

    def update_lead(self, lead_id: str, updates: dict):
        self.updates.append((lead_id, updates))


def run_graph(*, extraction: LeadExtraction, lead: dict, scheduler: FakeScheduler,
              captured: dict | None = None):
    def fake_reply(messages):
        if captured is not None:
            captured["reply_messages"] = messages
        return "ok"

    graph = build_graph(
        EngineDeps(
            extract=lambda messages: extraction,
            reply=fake_reply,
            update_lead=scheduler.update_lead,
            fork_lead=lambda **kwargs: "lead-2",
            compute_slots=scheduler.compute_slots,
            book_slot=scheduler.book_slot,
        )
    )
    return graph.invoke(
        {
            "tenant": make_tenant(),
            "lead": lead,
            "history": [],
            "inbound_text": "customer message",
        }
    )


# --- Offer flow ----------------------------------------------------------


def test_scheduling_request_offers_slots_and_persists_them():
    scheduler = FakeScheduler()
    captured: dict = {}
    run_graph(
        extraction=LeadExtraction(wants_scheduling=True),
        lead=make_lead(),
        scheduler=scheduler,
        captured=captured,
    )
    # Offered slots persisted as ISO strings for the next turn.
    offered_update = next(u for _, u in scheduler.updates if "offered_slots" in u)
    assert offered_update["offered_slots"] == [SLOT_1.isoformat(), SLOT_2.isoformat()]
    # Prompt carries a numbered menu in TENANT-LOCAL time (7.3.3).
    system_prompt = captured["reply_messages"][0].content
    assert "1. " in system_prompt
    assert "2:00 PM" in system_prompt  # 19:00 UTC == 2pm Chicago


def test_no_available_slots_apologizes():
    scheduler = FakeScheduler(slots=[])
    captured: dict = {}
    run_graph(
        extraction=LeadExtraction(wants_scheduling=True),
        lead=make_lead(),
        scheduler=scheduler,
        captured=captured,
    )
    assert scheduler.bookings == []
    assert "no time slots are currently available" in captured["reply_messages"][0].content.lower()


# --- Pick flow (7.3.2 / 7.3.4) --------------------------------------------


def test_chosen_slot_books_meeting_and_moves_pipeline():
    scheduler = FakeScheduler()
    lead = make_lead(offered_slots=[SLOT_1.isoformat(), SLOT_2.isoformat()])
    captured: dict = {}
    state = run_graph(
        extraction=LeadExtraction(chosen_slot_number=2),
        lead=lead,
        scheduler=scheduler,
        captured=captured,
    )
    assert len(scheduler.bookings) == 1
    booking = scheduler.bookings[0]
    assert booking["tenant_id"] == "acme"
    assert booking["lead_id"] == "lead-1"
    assert booking["lead_name"] == "Jane"
    assert booking["assigned_agent_id"] == "agent-1"
    assert booking["scheduled_at"] == SLOT_2
    assert state["booked_meeting_id"] == "meeting-1"

    # Pipeline advanced and the offer menu cleared.
    _, updates = next(
        (lid, u) for lid, u in scheduler.updates if "pipeline_status" in u
    )
    assert updates["pipeline_status"] == "Meeting Scheduled"
    assert updates["offered_slots"] == []
    assert "CONFIRMED" in captured["reply_messages"][0].content


def test_lost_booking_race_reoffers_fresh_slots():
    scheduler = FakeScheduler(booking_succeeds=False)
    lead = make_lead(offered_slots=[SLOT_1.isoformat()])
    captured: dict = {}
    state = run_graph(
        extraction=LeadExtraction(chosen_slot_number=1),
        lead=lead,
        scheduler=scheduler,
        captured=captured,
    )
    assert len(scheduler.bookings) == 1
    assert "booked_meeting_id" not in state
    # Fresh slots persisted and the prompt explains the slot was taken.
    offered_update = next(u for _, u in scheduler.updates if "offered_slots" in u)
    assert offered_update["offered_slots"] == [SLOT_1.isoformat(), SLOT_2.isoformat()]
    assert "just taken" in captured["reply_messages"][0].content.lower()
    # Pipeline must NOT move on a failed booking.
    assert not any("pipeline_status" in u for _, u in scheduler.updates)


def test_invalid_pick_number_falls_back_to_fresh_offer():
    scheduler = FakeScheduler()
    lead = make_lead(offered_slots=[SLOT_1.isoformat()])
    run_graph(
        extraction=LeadExtraction(chosen_slot_number=5),  # out of range
        lead=lead,
        scheduler=scheduler,
    )
    assert scheduler.bookings == []
    offered_update = next(u for _, u in scheduler.updates if "offered_slots" in u)
    assert offered_update["offered_slots"] == [SLOT_1.isoformat(), SLOT_2.isoformat()]


def test_no_scheduling_intent_skips_scheduler():
    scheduler = FakeScheduler()
    run_graph(
        extraction=LeadExtraction(name="Jane"),
        lead=make_lead(),
        scheduler=scheduler,
    )
    assert scheduler.bookings == []
    assert not any("offered_slots" in u for _, u in scheduler.updates)
