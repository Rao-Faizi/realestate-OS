"""Graph-level RAG flow tests — FTLD 5.3.2 / 5.3.3 routing behavior."""

import pytest

from core import config
from services.ai_engine.graph import EngineDeps, build_graph
from services.ai_engine.schemas import LeadExtraction

MATCHES = [
    {
        "property_id": "prop-1",
        "title": "Sunny 3BR",
        "price": 450_000,
        "location": "Austin",
        "type": "House",
        "embedding": [1.0, 0.0],
    },
    {
        "property_id": "prop-2",
        "title": "Downtown Loft",
        "price": 400_000,
        "location": "Austin",
        "type": "Apartment",
        "embedding": [0.9, 0.1],
    },
]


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
        "assigned_agent_id": None,
        "contact_info": {"name": "Jane", "phone": "15551234567", "city": "Austin"},
        "intent": "Buy",
        "budget": 500_000,
        "classification": "Hot",
        "pipeline_status": "Qualified",
    }
    lead.update(overrides)
    return lead


def run_graph(*, extraction: LeadExtraction, lead: dict, matches: list[dict],
              captured: dict | None = None):
    calls = {"match_args": []}

    def fake_match(tenant: dict, lead_doc: dict) -> list[dict]:
        calls["match_args"].append((tenant, lead_doc))
        return matches

    def fake_reply(messages):
        if captured is not None:
            captured["reply_messages"] = messages
        return "ok"

    graph = build_graph(
        EngineDeps(
            extract=lambda messages: extraction,
            reply=fake_reply,
            update_lead=lambda lead_id, updates: None,
            fork_lead=lambda **kwargs: "lead-2",
            match_properties=fake_match,
        )
    )
    state = graph.invoke(
        {
            "tenant": {"tenant_id": "acme", "company_name": "Acme Realty", "currency": "USD"},
            "lead": lead,
            "history": [],
            "inbound_text": "customer message",
        }
    )
    return state, calls


def test_buy_lead_asking_for_options_gets_matches():
    captured: dict = {}
    state, calls = run_graph(
        extraction=LeadExtraction(wants_property_matches=True),
        lead=make_lead(),
        matches=MATCHES,
        captured=captured,
    )
    assert len(calls["match_args"]) == 1
    assert state["matched_properties"] == MATCHES
    prompt = captured["reply_messages"][0].content
    # 5.3.2: title, price, and unique property ID all reach the prompt.
    assert "Sunny 3BR" in prompt
    assert "USD 450,000" in prompt
    assert "Ref: prop-1" in prompt
    assert "Ref: prop-2" in prompt


def test_new_budget_on_buy_intent_triggers_matching():
    _, calls = run_graph(
        extraction=LeadExtraction(budget=480_000),
        lead=make_lead(budget=None, classification=None),
        matches=MATCHES,
    )
    assert len(calls["match_args"]) == 1


def test_non_buy_intent_never_matches():
    _, calls = run_graph(
        extraction=LeadExtraction(wants_property_matches=True),
        lead=make_lead(intent="Sell"),
        matches=MATCHES,
    )
    assert calls["match_args"] == []


def test_plain_message_skips_matching():
    _, calls = run_graph(
        extraction=LeadExtraction(name="Jane"),
        lead=make_lead(),
        matches=MATCHES,
    )
    assert calls["match_args"] == []


def test_no_matches_prompts_honest_no_listings_note():
    captured: dict = {}
    run_graph(
        extraction=LeadExtraction(wants_property_matches=True),
        lead=make_lead(),
        matches=[],
        captured=captured,
    )
    prompt = captured["reply_messages"][0].content
    assert "no available listings" in prompt.lower()


def test_scheduling_intent_takes_priority_over_matching():
    _, calls = run_graph(
        extraction=LeadExtraction(wants_property_matches=True, wants_scheduling=True),
        lead=make_lead(),
        matches=MATCHES,
    )
    # The scheduling node handles the turn; matching is not invoked.
    assert calls["match_args"] == []


def test_minimum_price_never_reaches_the_prompt():
    """Even if a candidate dict carried negotiation data, the menu
    must not serialize it (defense in depth for 10.3.1)."""
    captured: dict = {}
    tainted = [dict(MATCHES[0], minimum_acceptable_price=390_000)]
    run_graph(
        extraction=LeadExtraction(wants_property_matches=True),
        lead=make_lead(),
        matches=tainted,
        captured=captured,
    )
    prompt = captured["reply_messages"][0].content
    assert "390,000" not in prompt
    assert "minimum_acceptable_price" not in prompt
