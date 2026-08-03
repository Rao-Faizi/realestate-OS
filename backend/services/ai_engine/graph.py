"""LangGraph qualification + matching + scheduling state machine
(FTLD Tickets 3, 5, 7, 10).

Per inbound message the graph runs:

    extract ──┬─(identity changed)──> fork_identity ─────────> reply
              └─(same person)───────> apply_updates ──┬──────> reply
                                          ├─(scheduling intent)──> schedule ──> reply
                                          ├─(numeric offer)──> negotiate ──> reply
                                          └─(buy intent + budget/ask)──> match_properties ──> reply

Conversation memory is durable by construction: the transcript lives
in Firestore (written by the Ticket 2 gateway) and is replayed into
the LLM context on every run, so state survives restarts and
multi-day gaps between customer replies (FTLD 3.3.1).

LLM calls and persistence are injected via EngineDeps so the graph
logic is fully unit-testable without Gemini or Firestore.
"""

from dataclasses import dataclass
from datetime import datetime
from typing import Any, Callable, TypedDict

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from langgraph.graph import END, START, StateGraph

from services.ai_engine.classification import classify_budget
from services.ai_engine.matching import format_property_menu
from services.ai_engine.negotiation import OfferVerdict, evaluate_offer
from services.ai_engine.prompts import (
    EXTRACTION_SYSTEM_PROMPT,
    IDENTITY_FORK_NOTE,
    NEGOTIATION_AT_ASKING_NOTE,
    NEGOTIATION_NO_MINIMUM_NOTE,
    NEGOTIATION_SERIOUS_NOTE,
    NEGOTIATION_TOO_LOW_NOTE,
    NEGOTIATION_UNRESOLVED_NOTE,
    PROPERTY_MATCHES_NOTE,
    PROPERTY_NONE_AVAILABLE_NOTE,
    REPLY_SYSTEM_PROMPT,
    SCHEDULING_CONFIRMED_NOTE,
    SCHEDULING_NONE_AVAILABLE_NOTE,
    SCHEDULING_OFFER_NOTE,
    SCHEDULING_SLOT_TAKEN_NOTE,
    format_known_data,
)
from services.ai_engine.schemas import LeadExtraction
from services.scheduler.slots import format_slot_local, format_slot_menu


@dataclass
class EngineDeps:
    """Injected effects: LLM calls and Firestore persistence."""

    extract: Callable[[list[BaseMessage]], LeadExtraction]
    reply: Callable[[list[BaseMessage]], str]
    update_lead: Callable[[str, dict], None]
    fork_lead: Callable[..., str]  # (old_lead_id=, tenant_id=, phone_number=, new_name=) -> new id
    # Scheduler effects (Ticket 7): both may be no-ops in tests.
    compute_slots: Callable[[dict], list[datetime]] = lambda tenant: []
    book_slot: Callable[..., str | None] = lambda **kwargs: None  # -> meeting_id | None
    # RAG property matching (Ticket 5): (tenant, lead) -> ranked matches.
    match_properties: Callable[[dict, dict], list[dict]] = lambda tenant, lead: []
    # Negotiation (Ticket 10): fetch listing + hidden minimum; notify agent.
    get_property_for_negotiation: Callable[[str], dict | None] = lambda pid: None
    notify_serious_offer: Callable[..., None] = lambda **kwargs: None


class EngineState(TypedDict, total=False):
    # inputs
    tenant: dict
    lead: dict            # full lead document at invocation time
    history: list[dict]   # transcript rows, oldest first
    inbound_text: str
    # working
    extraction: dict
    identity_forked: bool
    applied_updates: dict
    scheduling_note: str
    booked_meeting_id: str
    property_note: str
    matched_properties: list[dict]
    negotiation_note: str
    offer_verdict: str
    # output
    lead_id: str          # the lead the reply belongs to (changes on fork)
    reply: str


def _history_as_messages(history: list[dict]) -> list[BaseMessage]:
    """Convert transcript rows into LLM chat messages."""
    messages: list[BaseMessage] = []
    for row in history:
        body = row.get("body")
        if not body:
            continue
        if row.get("direction") == "inbound":
            messages.append(HumanMessage(content=body))
        else:
            messages.append(AIMessage(content=body))
    return messages


def build_graph(deps: EngineDeps):
    """Compile the qualification graph with the given effect handlers."""

    def extract_node(state: EngineState) -> dict[str, Any]:
        lead = state["lead"]
        tenant = state.get("tenant") or {}
        system = SystemMessage(
            content=EXTRACTION_SYSTEM_PROMPT.format(
                known_data=format_known_data(lead),
                currency=tenant.get("currency", "USD"),
            )
        )
        messages = [system, *_history_as_messages(state.get("history", []))]
        messages.append(HumanMessage(content=state["inbound_text"]))
        extraction = deps.extract(messages)
        return {"extraction": extraction.model_dump()}

    def route_after_extract(state: EngineState) -> str:
        return "fork_identity" if state["extraction"]["identity_changed"] else "apply_updates"

    def fork_identity_node(state: EngineState) -> dict[str, Any]:
        lead = state["lead"]
        extraction = state["extraction"]
        new_name = extraction.get("new_person_name")
        new_lead_id = deps.fork_lead(
            old_lead_id=lead["lead_id"],
            tenant_id=lead["tenant_id"],
            phone_number=lead["phone_number"],
            new_name=new_name,
        )
        # From here on the reply is generated for the NEW identity
        # with a blank qualification profile.
        new_lead = {
            "lead_id": new_lead_id,
            "tenant_id": lead["tenant_id"],
            "phone_number": lead["phone_number"],
            "contact_info": {"name": new_name, "phone": lead["phone_number"], "city": None},
            "intent": None,
            "budget": None,
            "classification": None,
        }
        return {
            "lead": new_lead,
            "lead_id": new_lead_id,
            "identity_forked": True,
            "history": [],  # the previous person's context must not leak
        }

    def apply_updates_node(state: EngineState) -> dict[str, Any]:
        lead = dict(state["lead"])
        extraction = state["extraction"]
        contact = dict(lead.get("contact_info") or {})
        updates: dict[str, Any] = {}

        if extraction.get("name") and extraction["name"] != contact.get("name"):
            contact["name"] = extraction["name"]
            updates["contact_info.name"] = extraction["name"]
        if extraction.get("city") and extraction["city"] != contact.get("city"):
            contact["city"] = extraction["city"]
            updates["contact_info.city"] = extraction["city"]
        if extraction.get("email") and extraction["email"] != contact.get("email"):
            contact["email"] = extraction["email"]
            updates["contact_info.email"] = extraction["email"]
        if extraction.get("intent") in ("Buy", "Sell", "Invest") and extraction[
            "intent"
        ] != lead.get("intent"):
            updates["intent"] = extraction["intent"]
            lead["intent"] = extraction["intent"]
        if extraction.get("budget") is not None and extraction["budget"] != lead.get("budget"):
            updates["budget"] = extraction["budget"]
            lead["budget"] = extraction["budget"]
            classification = classify_budget(extraction["budget"])
            if classification != lead.get("classification"):
                updates["classification"] = classification
                lead["classification"] = classification

        lead["contact_info"] = contact
        if updates:
            deps.update_lead(lead["lead_id"], updates)

        return {
            "lead": lead,
            "lead_id": lead["lead_id"],
            "identity_forked": False,
            "applied_updates": updates,
        }

    def route_after_updates(state: EngineState) -> str:
        extraction = state["extraction"]
        if extraction.get("wants_scheduling") or extraction.get("chosen_slot_number"):
            return "schedule"
        # Negotiation (Ticket 10) takes priority over property matching
        # when the customer states a numeric offer.
        if extraction.get("offer_amount") is not None:
            return "negotiate"
        # RAG matching (Ticket 5) fires for Buy-intent leads when the
        # customer asks for options, or right after their budget lands.
        lead = state["lead"]
        if lead.get("intent") == "Buy" and (
            extraction.get("wants_property_matches")
            or ("budget" in state.get("applied_updates", {}) and lead.get("budget"))
        ):
            return "match_properties"
        return "reply"

    def _resolve_property_id(extraction: dict, lead: dict) -> str | None:
        ref = extraction.get("referenced_property_id")
        if isinstance(ref, str) and ref.strip():
            return ref.strip()
        offered: list[str] = lead.get("offered_property_ids") or []
        if len(offered) == 1:
            return offered[0]
        return None

    def negotiate_node(state: EngineState) -> dict[str, Any]:
        """Evaluate a numeric offer against hidden minimums (FTLD 10).

        The minimum_acceptable_price is used ONLY inside this node —
        it never enters graph state visible to the reply prompt beyond
        the pre-written negotiation notes.
        """
        lead = state["lead"]
        tenant = state.get("tenant") or {}
        extraction = state["extraction"]
        currency = tenant.get("currency", "USD")
        offer = extraction.get("offer_amount")

        if offer is None or not isinstance(offer, (int, float)) or offer <= 0:
            return {"negotiation_note": ""}

        property_id = _resolve_property_id(extraction, lead)
        if not property_id:
            return {"negotiation_note": NEGOTIATION_UNRESOLVED_NOTE}

        listing = deps.get_property_for_negotiation(property_id)
        if listing is None or listing.get("tenant_id") != lead.get("tenant_id"):
            return {"negotiation_note": NEGOTIATION_UNRESOLVED_NOTE}
        if listing.get("status") == "Sold":
            return {
                "negotiation_note": (
                    "- NEGOTIATION: that property is no longer available. "
                    "Apologize and offer to share other current listings."
                )
            }

        list_price = listing.get("price")
        if not isinstance(list_price, (int, float)):
            return {"negotiation_note": NEGOTIATION_UNRESOLVED_NOTE}

        minimum = listing.get("minimum_acceptable_price")
        verdict = evaluate_offer(
            offer=float(offer),
            list_price=float(list_price),
            minimum_acceptable_price=float(minimum) if minimum is not None else None,
        )
        title = listing.get("title") or "the property"
        fmt = {
            "offer_amount": f"{currency} {offer:,.0f}",
            "property_title": title,
            "list_price": f"{currency} {list_price:,.0f}",
        }

        lead_updates: dict[str, Any] = {
            "last_offer_amount": float(offer),
            "last_offer_property_id": property_id,
            "last_offer_verdict": verdict.value,
        }

        if verdict == OfferVerdict.SERIOUS:
            lead_updates["pipeline_status"] = "Negotiation"
            deps.notify_serious_offer(
                tenant_id=lead["tenant_id"],
                lead_id=lead["lead_id"],
                lead_name=(lead.get("contact_info") or {}).get("name"),
                assigned_agent_id=lead.get("assigned_agent_id"),
                property_id=property_id,
                property_title=title,
                list_price=float(list_price),
                offer_amount=float(offer),
                currency=currency,
            )
            note = NEGOTIATION_SERIOUS_NOTE.format(**fmt)
        elif verdict == OfferVerdict.TOO_LOW:
            note = NEGOTIATION_TOO_LOW_NOTE.format(**fmt)
        elif verdict == OfferVerdict.AT_OR_ABOVE_ASKING:
            lead_updates["pipeline_status"] = "Negotiation"
            note = NEGOTIATION_AT_ASKING_NOTE.format(**fmt)
        else:
            note = NEGOTIATION_NO_MINIMUM_NOTE.format(**fmt)

        deps.update_lead(lead["lead_id"], lead_updates)
        lead.update(lead_updates)

        return {"negotiation_note": note, "offer_verdict": verdict.value, "lead": lead}

    def match_properties_node(state: EngineState) -> dict[str, Any]:
        """Retrieve up to 3 relevant listings for the reply prompt.

        Candidates arrive pre-filtered to non-Sold listings and
        WITHOUT any negotiation data — minimum_acceptable_price never
        enters graph state, so it cannot leak into a reply (5.3.3,
        10.3.1).
        """
        lead = state["lead"]
        tenant = state.get("tenant") or {}
        matches = deps.match_properties(tenant, lead)
        if not matches:
            return {"property_note": PROPERTY_NONE_AVAILABLE_NOTE, "matched_properties": []}
        deps.update_lead(
            lead["lead_id"],
            {"offered_property_ids": [m["property_id"] for m in matches]},
        )
        menu = format_property_menu(matches, tenant.get("currency", "USD"))
        return {
            "property_note": PROPERTY_MATCHES_NOTE.format(property_list=menu),
            "matched_properties": matches,
        }

    def schedule_node(state: EngineState) -> dict[str, Any]:
        """Autonomous scheduler (FTLD Ticket 7).

        Offered slots persist on the lead document (offered_slots,
        ISO-8601 UTC) so a pick arriving in a LATER message maps back
        to real datetimes. All customer-facing times are rendered in
        the tenant's timezone (7.3.3).
        """
        lead = state["lead"]
        tenant = state.get("tenant") or {}
        extraction = state["extraction"]
        tz_name = tenant.get("timezone", "UTC")

        def offer_fresh_slots(note_template: str) -> dict[str, Any]:
            slots = deps.compute_slots(tenant)
            if not slots:
                deps.update_lead(lead["lead_id"], {"offered_slots": []})
                return {"scheduling_note": SCHEDULING_NONE_AVAILABLE_NOTE}
            deps.update_lead(
                lead["lead_id"],
                {"offered_slots": [s.isoformat() for s in slots]},
            )
            return {
                "scheduling_note": note_template.format(
                    slot_menu=format_slot_menu(slots, tz_name)
                )
            }

        chosen = extraction.get("chosen_slot_number")
        offered: list[str] = lead.get("offered_slots") or []

        if chosen and 1 <= chosen <= len(offered):
            slot = datetime.fromisoformat(offered[chosen - 1])
            meeting_id = deps.book_slot(
                tenant_id=lead["tenant_id"],
                lead_id=lead["lead_id"],
                lead_name=(lead.get("contact_info") or {}).get("name"),
                assigned_agent_id=lead.get("assigned_agent_id"),
                scheduled_at=slot,
            )
            if meeting_id:
                deps.update_lead(
                    lead["lead_id"],
                    {"pipeline_status": "Meeting Scheduled", "offered_slots": []},
                )
                return {
                    "booked_meeting_id": meeting_id,
                    "scheduling_note": SCHEDULING_CONFIRMED_NOTE.format(
                        slot_label=format_slot_local(slot, tz_name)
                    ),
                }
            # Lost the race for that slot — re-offer fresh ones.
            return offer_fresh_slots(SCHEDULING_SLOT_TAKEN_NOTE)

        # Scheduling intent without a valid pick: offer a fresh menu.
        return offer_fresh_slots(SCHEDULING_OFFER_NOTE)

    def reply_node(state: EngineState) -> dict[str, Any]:
        lead = state["lead"]
        tenant = state.get("tenant") or {}
        system = SystemMessage(
            content=REPLY_SYSTEM_PROMPT.format(
                company_name=tenant.get("company_name", "our agency"),
                currency=tenant.get("currency", "USD"),
                known_data=format_known_data(lead),
                identity_note=IDENTITY_FORK_NOTE if state.get("identity_forked") else "",
                scheduling_note=state.get("scheduling_note", ""),
                property_note=state.get("property_note", ""),
                negotiation_note=state.get("negotiation_note", ""),
            )
        )
        messages = [system, *_history_as_messages(state.get("history", []))]
        messages.append(HumanMessage(content=state["inbound_text"]))
        return {"reply": deps.reply(messages)}

    graph = StateGraph(EngineState)
    graph.add_node("extract", extract_node)
    graph.add_node("fork_identity", fork_identity_node)
    graph.add_node("apply_updates", apply_updates_node)
    graph.add_node("schedule", schedule_node)
    graph.add_node("negotiate", negotiate_node)
    graph.add_node("match_properties", match_properties_node)
    graph.add_node("reply", reply_node)

    graph.add_edge(START, "extract")
    graph.add_conditional_edges("extract", route_after_extract)
    graph.add_edge("fork_identity", "reply")
    graph.add_conditional_edges("apply_updates", route_after_updates)
    graph.add_edge("schedule", "reply")
    graph.add_edge("negotiate", "reply")
    graph.add_edge("match_properties", "reply")
    graph.add_edge("reply", END)

    return graph.compile()
