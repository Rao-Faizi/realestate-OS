"""Inbound message orchestration.

Gateway-level pipeline: tenant resolution → lead resolution/creation →
transcript persistence → AI qualification turn (LangGraph, Ticket 3) →
reply dispatch. Falls back to static messages when the AI engine is
unconfigured or fails (SAD Section 4 error handling).
"""

import logging

from services.ai_engine import engine as ai_engine
from services.database.leads import (
    ResolvedLead,
    find_tenant_by_phone_number_id,
    resolve_or_create_lead,
    store_message,
)
from services.whatsapp.client import send_text_message
from services.whatsapp.parser import InboundMessage

logger = logging.getLogger("realestate_os.handler")

# SAD Section 5 — "Non-Text WhatsApp Messages" fallback.
NON_TEXT_FALLBACK = (
    "I can't process voice notes, images, or attachments just yet. "
    "Could you type your question, or would you like me to connect "
    "you with a human agent?"
)

# Sent when the AI engine has no API key configured (pre-launch state).
TEXT_ACKNOWLEDGMENT = (
    "Thanks for reaching out! One of our assistants will be with you "
    "in just a moment."
)

# SAD Section 4 — customer-facing fallback when the AI is down/overloaded.
AI_FAILURE_FALLBACK = (
    "We are experiencing a high volume of messages right now. "
    "A human agent will review your request shortly."
)


def _run_ai_turn(message: InboundMessage, lead: ResolvedLead) -> tuple[str, str]:
    """Generate a reply; returns (reply_text, lead_id_for_outbound)."""
    if not message.is_text:
        return NON_TEXT_FALLBACK, lead.lead_id

    if not ai_engine.is_configured():
        logger.warning("AI_ENGINE_NOT_CONFIGURED lead_id=%s", lead.lead_id)
        return TEXT_ACKNOWLEDGMENT, lead.lead_id

    try:
        result = ai_engine.process_inbound_text(
            lead_id=lead.lead_id,
            tenant_id=lead.tenant_id,
            text=message.text_body or "",
        )
    except Exception:
        logger.exception("AI_ENGINE_ERROR lead_id=%s", lead.lead_id)
        return AI_FAILURE_FALLBACK, lead.lead_id

    if result is None:
        return AI_FAILURE_FALLBACK, lead.lead_id

    # On an identity fork the reply belongs to the NEW lead's transcript.
    return result.reply, result.lead_id


def handle_inbound_message(message: InboundMessage) -> None:
    """Process one parsed inbound WhatsApp message end-to-end."""
    tenant_id = find_tenant_by_phone_number_id(message.phone_number_id)
    if tenant_id is None:
        logger.error(
            "WEBHOOK_TENANT_NOT_FOUND phone_number_id=%s wa_message_id=%s",
            message.phone_number_id,
            message.wa_message_id,
        )
        return

    lead = resolve_or_create_lead(
        tenant_id=tenant_id,
        phone_number=message.phone_number,
        profile_name=message.profile_name,
    )

    store_message(
        lead_id=lead.lead_id,
        tenant_id=tenant_id,
        direction="inbound",
        sender="customer",
        message_type=message.message_type,
        body=message.text_body,
        wa_message_id=message.wa_message_id,
        timestamp=message.timestamp,
    )

    # Human handoff (Ticket 6): when an agent paused the AI, the
    # gateway stays silent and lets the human respond.
    if lead.is_ai_paused:
        logger.info("AI_PAUSED_SKIP_REPLY lead_id=%s", lead.lead_id)
        return

    reply, reply_lead_id = _run_ai_turn(message, lead)

    sent_id = send_text_message(to=message.phone_number, body=reply)
    if sent_id is not None:
        store_message(
            lead_id=reply_lead_id,
            tenant_id=tenant_id,
            direction="outbound",
            sender="ai",
            message_type="text",
            body=reply,
            wa_message_id=sent_id,
        )
