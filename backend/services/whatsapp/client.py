"""Outbound WhatsApp message dispatcher (FTLD 2.3.4 / FeSD 3.1).

Sends text messages through the Meta Graph API. Every failure is
recorded through one standardized error log format (FTLD 2.3.5) so
operational tooling can grep a single shape.
"""

import logging

import httpx

from core.config import get_settings

logger = logging.getLogger("realestate_os.whatsapp")

_TIMEOUT_SECONDS = 15.0


def _log_api_error(*, status_code: int | None, detail: str, recipient: str) -> None:
    """Standardized error log entry for failed Meta API calls."""
    logger.error(
        "META_API_ERROR status=%s recipient=%s detail=%s",
        status_code if status_code is not None else "network",
        recipient,
        detail,
    )


def send_text_message(to: str, body: str) -> str | None:
    """Send a text message; returns the Meta message id, or None on failure.

    Payload shape follows FeSD Section 3.1.3 exactly.
    """
    settings = get_settings()
    url = (
        f"{settings.meta_graph_api_base_url}/{settings.meta_api_version}"
        f"/{settings.whatsapp_phone_number_id}/messages"
    )
    payload = {
        "messaging_product": "whatsapp",
        "recipient_type": "individual",
        "to": to,
        "type": "text",
        "text": {"preview_url": False, "body": body},
    }
    headers = {"Authorization": f"Bearer {settings.meta_graph_api_token}"}

    try:
        response = httpx.post(url, json=payload, headers=headers, timeout=_TIMEOUT_SECONDS)
    except httpx.HTTPError as exc:
        _log_api_error(status_code=None, detail=str(exc), recipient=to)
        return None

    if response.status_code >= 400:
        _log_api_error(status_code=response.status_code, detail=response.text, recipient=to)
        return None

    data = response.json()
    try:
        return data["messages"][0]["id"]
    except (KeyError, IndexError, TypeError):
        _log_api_error(
            status_code=response.status_code,
            detail=f"unexpected success payload: {data}",
            recipient=to,
        )
        return None
