"""LangGraph state machine tests — FTLD 3.3.1/3.3.2/3.3.3/3.3.5.

All effects (LLM calls, Firestore writes) are injected as fakes via
EngineDeps, so these tests exercise the real graph wiring without
Gemini or a database.
"""

import pytest
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

from core import config
from services.ai_engine.graph import EngineDeps, build_graph
from services.ai_engine.schemas import LeadExtraction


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
        "contact_info": {"name": None, "phone": "15551234567", "city": None},
        "intent": None,
        "budget": None,
        "classification": None,
        "pipeline_status": "New",
    }
    lead.update(overrides)
    return lead


def make_tenant() -> dict:
    return {"tenant_id": "acme", "company_name": "Acme Realty", "currency": "USD"}


class Recorder:
    """Fake persistence layer capturing every effect."""

    def __init__(self):
        self.updates: list[tuple[str, dict]] = []
        self.forks: list[dict] = []

    def update_lead(self, lead_id: str, updates: dict) -> None:
        self.updates.append((lead_id, updates))

    def fork_lead(self, **kwargs) -> str:
        self.forks.append(kwargs)
        return "lead-2"


def run_graph(
    *,
    extraction: LeadExtraction,
    lead: dict,
    history: list[dict] | None = None,
    reply_text: str = "Got it! What city are you in?",
    capture_llm_inputs: dict | None = None,
    tenant: dict | None = None,
):
    recorder = Recorder()

    def fake_extract(messages):
        if capture_llm_inputs is not None:
            capture_llm_inputs["extract_messages"] = messages
        return extraction

    def fake_reply(messages):
        if capture_llm_inputs is not None:
            capture_llm_inputs["reply_messages"] = messages
        return reply_text

    graph = build_graph(
        EngineDeps(
            extract=fake_extract,
            reply=fake_reply,
            update_lead=recorder.update_lead,
            fork_lead=recorder.fork_lead,
        )
    )
    state = graph.invoke(
        {
            "tenant": tenant if tenant is not None else make_tenant(),
            "lead": lead,
            "history": history or [],
            "inbound_text": "latest customer message",
        }
    )
    return state, recorder


# --- 3.3.2 / 3.3.3: structured extraction persisted ------------------


def test_extracted_fields_written_to_lead():
    extraction = LeadExtraction(
        name="Jane Buyer",
        email="jane@example.com",
        city="Austin",
        intent="Buy",
        budget=750_000,
    )
    state, recorder = run_graph(extraction=extraction, lead=make_lead())

    assert len(recorder.updates) == 1
    lead_id, updates = recorder.updates[0]
    assert lead_id == "lead-1"
    assert updates["contact_info.name"] == "Jane Buyer"
    assert updates["contact_info.email"] == "jane@example.com"
    assert updates["contact_info.city"] == "Austin"
    assert updates["intent"] == "Buy"
    assert updates["budget"] == 750_000
    assert state["reply"] == "Got it! What city are you in?"
    assert state["lead_id"] == "lead-1"


def test_no_write_when_nothing_new():
    extraction = LeadExtraction()  # nothing learned
    state, recorder = run_graph(extraction=extraction, lead=make_lead())
    assert recorder.updates == []
    assert state["reply"]


def test_known_values_not_rewritten():
    lead = make_lead(
        contact_info={"name": "Jane Buyer", "phone": "15551234567", "city": "Austin"},
        intent="Buy",
    )
    extraction = LeadExtraction(name="Jane Buyer", city="Austin", intent="Buy")
    _, recorder = run_graph(extraction=extraction, lead=lead)
    assert recorder.updates == []


def test_invalid_intent_value_ignored():
    extraction = LeadExtraction(intent="Rent")  # not in Buy/Sell/Invest
    _, recorder = run_graph(extraction=extraction, lead=make_lead())
    assert recorder.updates == []


# --- 3.3.4: classification follows the budget -------------------------


def test_budget_triggers_classification():
    extraction = LeadExtraction(budget=1_200_000)
    _, recorder = run_graph(extraction=extraction, lead=make_lead())
    _, updates = recorder.updates[0]
    assert updates["budget"] == 1_200_000
    assert updates["classification"] == "VIP"


def test_low_budget_classified_cold():
    extraction = LeadExtraction(budget=50_000)
    _, recorder = run_graph(extraction=extraction, lead=make_lead())
    _, updates = recorder.updates[0]
    assert updates["classification"] == "Cold"


# --- 3.3.5: shared-phone identity fork ---------------------------------


def test_identity_change_forks_new_lead():
    extraction = LeadExtraction(identity_changed=True, new_person_name="Sarah")
    state, recorder = run_graph(extraction=extraction, lead=make_lead())

    assert len(recorder.forks) == 1
    fork = recorder.forks[0]
    assert fork["old_lead_id"] == "lead-1"
    assert fork["tenant_id"] == "acme"
    assert fork["phone_number"] == "15551234567"
    assert fork["new_name"] == "Sarah"

    # Reply is attributed to the NEW identity, not the old one.
    assert state["lead_id"] == "lead-2"
    assert state["identity_forked"] is True
    # The old person's profile is never written to on a fork turn.
    assert recorder.updates == []


def test_identity_fork_does_not_leak_previous_context(capsys):
    captured: dict = {}
    extraction = LeadExtraction(identity_changed=True, new_person_name="Sarah")
    history = [
        {"direction": "inbound", "body": "I'm John, budget is 900k"},
        {"direction": "outbound", "body": "Great John!"},
    ]
    run_graph(
        extraction=extraction,
        lead=make_lead(),
        history=history,
        capture_llm_inputs=captured,
    )
    reply_messages = captured["reply_messages"]
    # System prompt + the current turn only — John's history is dropped.
    non_system = [m for m in reply_messages if not isinstance(m, SystemMessage)]
    assert len(non_system) == 1
    system_prompt = reply_messages[0].content
    assert "NEW person" in system_prompt


# --- 3.3.1: conversational memory flows into the LLM -------------------


def test_history_replayed_into_extraction_context():
    captured: dict = {}
    history = [
        {"direction": "inbound", "body": "Hi, I want to buy a house"},
        {"direction": "outbound", "body": "Great! What's your name?"},
        {"direction": "inbound", "body": "Jane"},
    ]
    run_graph(
        extraction=LeadExtraction(),
        lead=make_lead(),
        history=history,
        capture_llm_inputs=captured,
    )
    messages = captured["extract_messages"]
    assert isinstance(messages[0], SystemMessage)
    human = [m.content for m in messages if isinstance(m, HumanMessage)]
    ai = [m.content for m in messages if isinstance(m, AIMessage)]
    assert "Hi, I want to buy a house" in human
    assert "Jane" in human
    assert "Great! What's your name?" in ai
    assert human[-1] == "latest customer message"


def test_tenant_currency_injected_into_prompts():
    """FTLD 8.3.2 — the AI speaks the tenant's configured currency."""
    captured: dict = {}
    tenant = {
        "tenant_id": "acme",
        "company_name": "Acme Realty Dubai",
        "currency": "AED",
    }
    run_graph(
        extraction=LeadExtraction(),
        lead=make_lead(),
        capture_llm_inputs=captured,
        tenant=tenant,
    )
    assert "AED" in captured["extract_messages"][0].content
    reply_system = captured["reply_messages"][0].content
    assert "AED" in reply_system
    assert "USD" not in reply_system


def test_known_data_injected_into_prompts():
    captured: dict = {}
    lead = make_lead(
        contact_info={"name": "Jane", "phone": "15551234567", "city": "Austin"},
        budget=500_000,
    )
    run_graph(extraction=LeadExtraction(), lead=lead, capture_llm_inputs=captured)
    extract_system = captured["extract_messages"][0].content
    reply_system = captured["reply_messages"][0].content
    for prompt in (extract_system, reply_system):
        assert "Jane" in prompt
        assert "Austin" in prompt
    assert "Acme Realty" in reply_system
    assert "USD" in reply_system
