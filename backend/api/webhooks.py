"""Meta WhatsApp webhook endpoints (FTLD Ticket 2).

GET  /api/webhooks/whatsapp — Meta subscription verification (hub.challenge).
POST /api/webhooks/whatsapp — inbound message receiver.

POST always answers 200 once the request is authenticated: Meta
aggressively retries non-2xx deliveries, so processing failures are
logged and handled internally instead of surfacing as errors.
"""

import json
import logging
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Query, Request
from fastapi.responses import PlainTextResponse

from core.config import Settings, get_settings
from services.whatsapp.handler import handle_inbound_message
from services.whatsapp.parser import parse_webhook_payload
from services.whatsapp.security import verify_signature

logger = logging.getLogger("realestate_os.webhooks")

router = APIRouter(prefix="/api/webhooks", tags=["webhooks"])


@router.get("/whatsapp")
def verify_webhook(
    settings: Annotated[Settings, Depends(get_settings)],
    hub_mode: Annotated[str, Query(alias="hub.mode")] = "",
    hub_verify_token: Annotated[str, Query(alias="hub.verify_token")] = "",
    hub_challenge: Annotated[str, Query(alias="hub.challenge")] = "",
) -> PlainTextResponse:
    """Answer Meta's one-time subscription handshake (FTLD 2.3.1)."""
    if (
        hub_mode == "subscribe"
        and settings.whatsapp_webhook_verify_token
        and hub_verify_token == settings.whatsapp_webhook_verify_token
    ):
        return PlainTextResponse(hub_challenge)
    raise HTTPException(status_code=403, detail="Verification failed")


@router.post("/whatsapp")
async def receive_webhook(
    request: Request,
    background_tasks: BackgroundTasks,
    settings: Annotated[Settings, Depends(get_settings)],
    x_hub_signature_256: Annotated[str | None, Header()] = None,
) -> dict[str, str]:
    raw_body = await request.body()

    # Authenticity: HMAC-SHA256 of the raw body with the Meta app secret.
    if settings.meta_app_secret:
        if not verify_signature(raw_body, x_hub_signature_256, settings.meta_app_secret):
            logger.error("WEBHOOK_SIGNATURE_INVALID")
            raise HTTPException(status_code=403, detail="Invalid signature")
    elif settings.is_production:
        # Never accept unsigned webhooks in production.
        logger.error("WEBHOOK_SIGNATURE_UNCONFIGURED environment=production")
        raise HTTPException(status_code=403, detail="Webhook signature not configured")

    try:
        payload = json.loads(raw_body)
    except json.JSONDecodeError:
        logger.error("WEBHOOK_INVALID_JSON")
        return {"status": "ignored"}

    messages = parse_webhook_payload(payload)
    for message in messages:
        # Processed after the 200 response — Meta requires fast ACKs.
        background_tasks.add_task(handle_inbound_message, message)

    return {"status": "received"}
