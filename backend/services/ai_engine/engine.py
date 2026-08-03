"""Public entry point of the AI engine.

Wires real Gemini LLMs and Firestore persistence into the LangGraph
state machine. The WhatsApp handler calls process_inbound_text() for
every text message from a customer whose AI is not paused.
"""

import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from functools import lru_cache

from langchain_core.messages import BaseMessage
from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings

from core.config import get_settings
from services.ai_engine.graph import EngineDeps, build_graph
from services.ai_engine.matching import build_query_text, rank_matches
from services.ai_engine.schemas import LeadExtraction
from services.database.leads import (
    fetch_recent_messages,
    fork_lead_identity,
    get_lead,
    get_tenant,
    update_lead_fields,
)
from services.database.meetings import book_meeting, fetch_upcoming_booked
from services.database.properties import fetch_matching_candidates, get_property_for_negotiation
from services.notifications.agent import notify_serious_offer
from services.scheduler.slots import SchedulingConfig, SlotQuery, compute_available_slots

logger = logging.getLogger("realestate_os.ai_engine")


@dataclass(frozen=True)
class EngineResult:
    reply: str
    lead_id: str            # may differ from the input lead on identity fork
    identity_forked: bool


@lru_cache
def _make_llm() -> ChatGoogleGenerativeAI:
    settings = get_settings()
    return ChatGoogleGenerativeAI(
        model=settings.gemini_model,
        google_api_key=settings.gemini_api_key,
        temperature=0.3,
    )


@lru_cache
def _make_embedder() -> GoogleGenerativeAIEmbeddings:
    settings = get_settings()
    return GoogleGenerativeAIEmbeddings(
        model=settings.gemini_embedding_model,
        google_api_key=settings.gemini_api_key,
    )


def embed_text(text: str) -> list[float] | None:
    """Embed a text for RAG storage/retrieval; None when unavailable."""
    if not get_settings().gemini_api_key:
        return None
    try:
        return _make_embedder().embed_query(text)
    except Exception:
        logger.exception("EMBEDDING_FAILED")
        return None


def _extract(messages: list[BaseMessage]) -> LeadExtraction:
    structured = _make_llm().with_structured_output(LeadExtraction)
    result = structured.invoke(messages)
    if isinstance(result, LeadExtraction):
        return result
    return LeadExtraction.model_validate(result)


def _reply(messages: list[BaseMessage]) -> str:
    response = _make_llm().invoke(messages)
    content = response.content
    if isinstance(content, list):
        content = " ".join(part for part in content if isinstance(part, str))
    return str(content).strip()


def _compute_slots(tenant: dict) -> list[datetime]:
    """Free slots for this tenant from live bookings (FTLD 7.3.2)."""
    tenant_id = tenant.get("tenant_id")
    if not tenant_id:
        return []
    return compute_available_slots(
        SlotQuery(
            config=SchedulingConfig.from_tenant(tenant),
            tz_name=tenant.get("timezone", "UTC"),
            now_utc=datetime.now(timezone.utc),
            booked_utc=fetch_upcoming_booked(tenant_id),
        )
    )


def generate_follow_up(tenant: dict, lead: dict, stage: int) -> str:
    """Personalized re-engagement text for follow-up `stage` (0-based).

    Uses the LLM with the lead's transcript for context (FTLD 9.3.2);
    falls back to a deterministic context-aware template when the AI
    provider is unconfigured or errors.
    """
    from services.ai_engine.prompts import FOLLOW_UP_SYSTEM_PROMPT, format_known_data
    from services.follow_up.policy import build_template_follow_up

    if not is_configured():
        return build_template_follow_up(lead, stage)

    try:
        from langchain_core.messages import AIMessage, HumanMessage, SystemMessage

        system = SystemMessage(
            content=FOLLOW_UP_SYSTEM_PROMPT.format(
                company_name=tenant.get("company_name", "our agency"),
                currency=tenant.get("currency", "USD"),
                known_data=format_known_data(lead),
                follow_up_number=stage + 1,
            )
        )
        history = fetch_recent_messages(
            lead["lead_id"], limit=get_settings().ai_history_limit
        )
        messages: list[BaseMessage] = [system]
        for row in history:
            body = row.get("body")
            if not body:
                continue
            if row.get("direction") == "inbound":
                messages.append(HumanMessage(content=body))
            else:
                messages.append(AIMessage(content=body))
        text = _reply(messages)
        return text or build_template_follow_up(lead, stage)
    except Exception:
        logger.exception("FOLLOW_UP_GENERATION_FAILED lead_id=%s", lead.get("lead_id"))
        return build_template_follow_up(lead, stage)


def _match_properties(tenant: dict, lead: dict) -> list[dict]:
    """RAG retrieval (FTLD 5.3.2): rank live non-Sold listings against
    the lead's preferences. Falls back to budget-only ranking when the
    query embedding cannot be computed."""
    tenant_id = tenant.get("tenant_id")
    if not tenant_id:
        return []
    candidates = fetch_matching_candidates(tenant_id)
    if not candidates:
        return []
    query_embedding = embed_text(build_query_text(lead))
    return rank_matches(
        candidates,
        query_embedding=query_embedding,
        budget=lead.get("budget"),
        budget_headroom=get_settings().property_match_budget_headroom,
    )


@lru_cache
def _compiled_graph():
    deps = EngineDeps(
        extract=_extract,
        reply=_reply,
        update_lead=update_lead_fields,
        fork_lead=fork_lead_identity,
        compute_slots=_compute_slots,
        book_slot=book_meeting,
        match_properties=_match_properties,
        get_property_for_negotiation=get_property_for_negotiation,
        notify_serious_offer=notify_serious_offer,
    )
    return build_graph(deps)


def is_configured() -> bool:
    return bool(get_settings().gemini_api_key)


def process_inbound_text(*, lead_id: str, tenant_id: str, text: str) -> EngineResult | None:
    """Run one qualification turn; returns None when the engine cannot run."""
    lead = get_lead(lead_id)
    if lead is None:
        logger.error("AI_ENGINE_LEAD_NOT_FOUND lead_id=%s", lead_id)
        return None

    tenant = get_tenant(tenant_id) or {}
    history = fetch_recent_messages(lead_id, limit=get_settings().ai_history_limit)

    # The gateway stores the inbound message before invoking the
    # engine — drop it from history so it isn't duplicated as both
    # context and the current turn.
    if history and history[-1].get("direction") == "inbound" and history[-1].get("body") == text:
        history = history[:-1]

    final_state = _compiled_graph().invoke(
        {
            "tenant": tenant,
            "lead": lead,
            "history": history,
            "inbound_text": text,
        }
    )

    reply = final_state.get("reply", "").strip()
    if not reply:
        logger.error("AI_ENGINE_EMPTY_REPLY lead_id=%s", lead_id)
        return None

    return EngineResult(
        reply=reply,
        lead_id=final_state.get("lead_id", lead_id),
        identity_forked=bool(final_state.get("identity_forked")),
    )
