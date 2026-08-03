"""System health alerts from Agents to Admins."""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from google.cloud.firestore_v1.base_query import FieldFilter

from services.database.firebase_admin import get_firestore
from services.notifications.agent import NOTIFICATIONS_COLLECTION, USERS_COLLECTION

logger = logging.getLogger("realestate_os.notifications")


def _tenant_admins(tenant_id: str) -> list[dict]:
    db = get_firestore()
    admins = (
        db.collection(USERS_COLLECTION)
        .where(filter=FieldFilter("tenant_id", "==", tenant_id))
        .where(filter=FieldFilter("role", "==", "Admin"))
        .get()
    )
    return [
        {"user_id": doc.id, "email": (doc.to_dict() or {}).get("email")}
        for doc in admins
        if (doc.to_dict() or {}).get("is_active", True)
    ]


def notify_system_health_alert(
    *,
    tenant_id: str,
    actor_id: str,
    actor_role: str,
    service_name: str | None,
    message: str,
    overall_status: str,
) -> int:
    """Write a health alert to each tenant Admin's notification inbox."""
    recipients = _tenant_admins(tenant_id)
    if not recipients:
        logger.warning("HEALTH_ALERT_NO_ADMIN tenant=%s", tenant_id)
        return 0

    title = "System health alert"
    if service_name:
        title = f"Health alert: {service_name}"

    body = message.strip() or f"Overall system status is {overall_status}."
    if actor_role == "Agent":
        body = f"Agent report — {body}"

    now = datetime.now(timezone.utc)
    db = get_firestore()
    for recipient in recipients:
        doc_ref = db.collection(NOTIFICATIONS_COLLECTION).document()
        doc_ref.set(
            {
                "notification_id": doc_ref.id,
                "tenant_id": tenant_id,
                "recipient_id": recipient["user_id"],
                "type": "SYSTEM_HEALTH_ALERT",
                "title": title,
                "body": body,
                "service_name": service_name or "",
                "overall_status": overall_status,
                "reported_by": actor_id,
                "lead_id": "",
                "property_id": "",
                "offer_amount": 0,
                "is_read": False,
                "created_at": now,
            }
        )

    logger.info(
        "HEALTH_ALERT_SENT tenant=%s actor=%s recipients=%s",
        tenant_id,
        actor_id,
        len(recipients),
    )
    return len(recipients)
