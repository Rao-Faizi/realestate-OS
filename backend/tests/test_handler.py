"""Handler fallback tests — SAD Section 4/5 error handling."""

from datetime import datetime, timezone

import pytest

from services.database.leads import ResolvedLead
from services.whatsapp import handler
from services.whatsapp.parser import InboundMessage


def make_message(message_type="text", body="hello") -> InboundMessage:
    return InboundMessage(
        wa_message_id="wamid.X",
        phone_number="15551234567",
        profile_name="Jane",
        message_type=message_type,
        text_body=body if message_type == "text" else None,
        timestamp=datetime.now(timezone.utc),
        phone_number_id="phone-id-1",
    )


def make_lead() -> ResolvedLead:
    return ResolvedLead(lead_id="lead-1", tenant_id="acme", created=False, is_ai_paused=False)


def test_non_text_gets_graceful_fallback():
    reply, lead_id = handler._run_ai_turn(make_message("audio"), make_lead())
    assert reply == handler.NON_TEXT_FALLBACK
    assert lead_id == "lead-1"


def test_unconfigured_engine_gets_static_ack(monkeypatch):
    monkeypatch.setattr(handler.ai_engine, "is_configured", lambda: False)
    reply, _ = handler._run_ai_turn(make_message(), make_lead())
    assert reply == handler.TEXT_ACKNOWLEDGMENT


def test_engine_exception_gets_failure_fallback(monkeypatch):
    monkeypatch.setattr(handler.ai_engine, "is_configured", lambda: True)

    def boom(**kwargs):
        raise RuntimeError("gemini down")

    monkeypatch.setattr(handler.ai_engine, "process_inbound_text", boom)
    reply, lead_id = handler._run_ai_turn(make_message(), make_lead())
    assert reply == handler.AI_FAILURE_FALLBACK
    assert lead_id == "lead-1"


def test_engine_result_routes_reply_to_forked_lead(monkeypatch):
    monkeypatch.setattr(handler.ai_engine, "is_configured", lambda: True)
    monkeypatch.setattr(
        handler.ai_engine,
        "process_inbound_text",
        lambda **kwargs: handler.ai_engine.EngineResult(
            reply="Welcome Sarah!", lead_id="lead-2", identity_forked=True
        ),
    )
    reply, lead_id = handler._run_ai_turn(make_message(), make_lead())
    assert reply == "Welcome Sarah!"
    assert lead_id == "lead-2"
