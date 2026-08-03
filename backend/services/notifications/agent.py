"""Agent notifications for serious offers (FTLD Ticket 10.3.3).

Writes a real-time Firestore notification the assigned Agent (or all
tenant Admins when unassigned) can see in the PWA, and optionally
sends email when SMTP is configured for the instance.
"""

import logging
import smtplib
from datetime import datetime, timezone
from email.message import EmailMessage

from google.cloud.firestore_v1.base_query import FieldFilter

from core.config import get_settings
from services.database.firebase_admin import get_firestore

logger = logging.getLogger("realestate_os.notifications")

NOTIFICATIONS_COLLECTION = "notifications"
USERS_COLLECTION = "users"


def _smtp_configured() -> bool:
    s = get_settings()
    return bool(s.smtp_host and s.smtp_from)


def _send_email(*, to: str, subject: str, body: str) -> None:
    settings = get_settings()
    if not _smtp_configured():
        return
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.smtp_from
    msg["To"] = to
    msg.set_content(body)
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            if settings.smtp_use_tls:
                server.starttls()
            if settings.smtp_user and settings.smtp_password:
                server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
        logger.info("NOTIFICATION_EMAIL_SENT to=%s subject=%s", to, subject)
    except Exception:
        logger.exception("NOTIFICATION_EMAIL_FAILED to=%s", to)


def _resolve_recipients(tenant_id: str, assigned_agent_id: str | None) -> list[dict]:
    """Assigned agent first; if none, notify all active Admins."""
    db = get_firestore()
    if assigned_agent_id:
        doc = db.collection(USERS_COLLECTION).document(assigned_agent_id).get()
        if doc.exists:
            data = doc.to_dict() or {}
            if data.get("tenant_id") == tenant_id and data.get("is_active", True):
                return [{"user_id": doc.id, "email": data.get("email")}]
        return []

    admins = (
        db.collection(USERS_COLLECTION)
        .where(filter=FieldFilter("tenant_id", "==", tenant_id))
        .where(filter=FieldFilter("role", "==", "Admin"))
        .get()
    )
    return [
        {"user_id": d.id, "email": (d.to_dict() or {}).get("email")}
        for d in admins
        if (d.to_dict() or {}).get("is_active", True)
    ]


def notify_serious_offer(
    *,
    tenant_id: str,
    lead_id: str,
    lead_name: str | None,
    assigned_agent_id: str | None,
    property_id: str,
    property_title: str,
    list_price: float,
    offer_amount: float,
    currency: str,
) -> None:
    """Persist + optionally email a Serious-offer alert (FTLD 10.3.3)."""
    recipients = _resolve_recipients(tenant_id, assigned_agent_id)
    if not recipients:
        logger.warning(
            "SERIOUS_OFFER_NO_RECIPIENT tenant=%s lead=%s", tenant_id, lead_id
        )
        return

    name = lead_name or "A lead"
    title = f"Serious offer on {property_title}"
    body = (
        f"{name} offered {currency} {offer_amount:,.0f} on "
        f'"{property_title}" (asking {currency} {list_price:,.0f}). '
        f"Review in the CRM: lead {lead_id}, property Ref {property_id}."
    )
    now = datetime.now(timezone.utc)
    db = get_firestore()

    for recipient in recipients:
        doc_ref = db.collection(NOTIFICATIONS_COLLECTION).document()
        doc_ref.set(
            {
                "notification_id": doc_ref.id,
                "tenant_id": tenant_id,
                "recipient_id": recipient["user_id"],
                "type": "SERIOUS_OFFER",
                "title": title,
                "body": body,
                "lead_id": lead_id,
                "property_id": property_id,
                "offer_amount": offer_amount,
                "is_read": False,
                "created_at": now,
            }
        )
        email = recipient.get("email")
        if isinstance(email, str) and email:
            _send_email(to=email, subject=title, body=body)

    logger.info(
        "SERIOUS_OFFER_NOTIFIED lead=%s property=%s recipients=%s",
        lead_id,
        property_id,
        len(recipients),
    )
