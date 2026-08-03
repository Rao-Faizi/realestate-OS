"""Negotiation graph flow tests — FTLD 10.3.2 / 10.3.3."""

import pytest

from core import config
from services.ai_engine.graph import EngineDeps, build_graph
from services.ai_engine.schemas import LeadExtraction

LISTING = {
    "property_id": "prop-1",
    "tenant_id": "acme",
    "title": "Sunny 3BR",
    "price": 750_000,
    "location": "Austin",
    "type": "House",
    "status": "Available",
    "minimum_acceptable_price": 700_000,
}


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
        "budget": 800_000,
        "classification": "Hot",
        "pipeline_status": "Qualified",
        "offered_property_ids": ["prop-1"],
    }
    lead.update(overrides)
    return lead


def run_graph(*, extraction: LeadExtraction, lead: dict, captured: dict | None = None):
    calls = {"notify": [], "updates": []}

    def fake_notify(**kwargs):
        calls["notify"].append(kwargs)

    def fake_update(lead_id, updates):
        calls["updates"].append((lead_id, updates))

    def fake_reply(messages):
        if captured is not None:
            captured["reply_messages"] = messages
        return "ok"

    graph = build_graph(
        EngineDeps(
            extract=lambda messages: extraction,
            reply=fake_reply,
            update_lead=fake_update,
            fork_lead=lambda **kwargs: "lead-2",
            get_property_for_negotiation=lambda pid: LISTING if pid == "prop-1" else None,
            notify_serious_offer=fake_notify,
        )
    )
    state = graph.invoke(
        {
            "tenant": {"tenant_id": "acme", "company_name": "Acme", "currency": "USD"},
            "lead": lead,
            "history": [],
            "inbound_text": "I can offer 720k",
        }
    )
    return state, calls


def test_serious_offer_moves_to_negotiation_and_notifies_agent():
    captured: dict = {}
    state, calls = run_graph(
        extraction=LeadExtraction(offer_amount=720_000, referenced_property_id="prop-1"),
        lead=make_lead(),
        captured=captured,
    )
    assert state["offer_verdict"] == "Serious"
    _, updates = calls["updates"][0]
    assert updates["pipeline_status"] == "Negotiation"
    assert updates["last_offer_verdict"] == "Serious"
    assert updates["last_offer_amount"] == 720_000
    assert len(calls["notify"]) == 1
    assert calls["notify"][0]["offer_amount"] == 720_000
    prompt = captured["reply_messages"][0].content
    assert "SERIOUS" in prompt
    assert "700,000" not in prompt  # hidden minimum must not leak


def test_offer_below_minimum_does_not_notify():
    captured: dict = {}
    _, calls = run_graph(
        extraction=LeadExtraction(offer_amount=650_000, referenced_property_id="prop-1"),
        lead=make_lead(),
        captured=captured,
    )
    assert calls["notify"] == []
    _, updates = calls["updates"][0]
    assert updates.get("pipeline_status") != "Negotiation"
    assert "700,000" not in captured["reply_messages"][0].content


def test_offer_at_asking_moves_pipeline_without_notify():
    _, calls = run_graph(
        extraction=LeadExtraction(offer_amount=750_000, referenced_property_id="prop-1"),
        lead=make_lead(),
    )
    assert calls["notify"] == []
    _, updates = calls["updates"][0]
    assert updates["pipeline_status"] == "Negotiation"


def test_unresolved_property_asks_for_ref():
    captured: dict = {}
    run_graph(
        extraction=LeadExtraction(offer_amount=720_000),
        lead=make_lead(offered_property_ids=[]),
        captured=captured,
    )
    assert "ref id" in captured["reply_messages"][0].content.lower()


def test_negotiation_takes_priority_over_property_matching():
    match_calls: list = []
    graph = build_graph(
        EngineDeps(
            extract=lambda messages: LeadExtraction(
                offer_amount=720_000, referenced_property_id="prop-1", wants_property_matches=True
            ),
            reply=lambda messages: "ok",
            update_lead=lambda lead_id, updates: None,
            fork_lead=lambda **kwargs: "lead-2",
            match_properties=lambda tenant, lead: match_calls.append(True) or [],
            get_property_for_negotiation=lambda pid: LISTING,
            notify_serious_offer=lambda **kwargs: None,
        )
    )
    graph.invoke(
        {
            "tenant": {"tenant_id": "acme", "currency": "USD"},
            "lead": make_lead(),
            "history": [],
            "inbound_text": "offer",
        }
    )
    assert match_calls == []
