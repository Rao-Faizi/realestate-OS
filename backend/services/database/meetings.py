"""Firestore access for the `meetings` collection (FTLD Ticket 7).

Double-booking guard: the document id is derived deterministically
from (tenant_id, slot start), so two concurrent bookings of the same
slot race on the SAME document and Firestore's create() rejects the
loser atomically — no transaction needed (FTLD 7.3.2).
"""

import logging
from datetime import datetime, timedelta, timezone

from google.api_core.exceptions import AlreadyExists
from google.cloud.firestore_v1.base_query import FieldFilter

from services.database.firebase_admin import get_firestore

logger = logging.getLogger("realestate_os.meetings")

MEETINGS_COLLECTION = "meetings"


def _slot_doc_id(tenant_id: str, scheduled_at: datetime) -> str:
    stamp = scheduled_at.astimezone(timezone.utc).strftime("%Y%m%dT%H%M")
    return f"{tenant_id}__{stamp}"


def fetch_booked_slots(tenant_id: str, *, start: datetime, end: datetime) -> list[datetime]:
    """Start times (UTC) of non-cancelled meetings in [start, end)."""
    db = get_firestore()
    query = (
        db.collection(MEETINGS_COLLECTION)
        .where("tenant_id", "==", tenant_id)
        .where("scheduled_at", ">=", start)
        .where("scheduled_at", "<", end)
    )
    booked: list[datetime] = []
    for doc in query.stream():
        data = doc.to_dict() or {}
        if data.get("status") == "Cancelled":
            continue
        scheduled = data.get("scheduled_at")
        if isinstance(scheduled, datetime):
            booked.append(scheduled.astimezone(timezone.utc))
    return booked


def book_meeting(
    *,
    tenant_id: str,
    lead_id: str,
    lead_name: str | None,
    assigned_agent_id: str | None,
    scheduled_at: datetime,
    meeting_type: str = "Physical",
) -> str | None:
    """Create a meeting; returns its id, or None if the slot was taken."""
    scheduled_utc = scheduled_at.astimezone(timezone.utc)
    doc_id = _slot_doc_id(tenant_id, scheduled_utc)
    db = get_firestore()
    try:
        db.collection(MEETINGS_COLLECTION).document(doc_id).create(
            {
                "meeting_id": doc_id,
                "tenant_id": tenant_id,
                "lead_id": lead_id,
                "lead_name": lead_name,
                "assigned_agent_id": assigned_agent_id,
                "scheduled_at": scheduled_utc,
                "type": meeting_type if meeting_type in ("Online", "Physical") else "Physical",
                "status": "Booked",
                "created_at": datetime.now(timezone.utc),
            }
        )
    except AlreadyExists:
        logger.info("MEETING_SLOT_TAKEN tenant=%s slot=%s", tenant_id, scheduled_utc)
        return None
    logger.info("MEETING_BOOKED tenant=%s lead=%s slot=%s", tenant_id, lead_id, scheduled_utc)
    return doc_id


def fetch_upcoming_booked(tenant_id: str, *, days_ahead: int = 8) -> list[datetime]:
    """Booked slot starts from now through days_ahead (slot computation input)."""
    now = datetime.now(timezone.utc)
    return fetch_booked_slots(tenant_id, start=now, end=now + timedelta(days=days_ahead))


def list_meetings_for_tenant(tenant_id: str) -> list[dict]:
    """All meetings for a tenant (team metrics, Ticket 12)."""
    db = get_firestore()
    query = db.collection(MEETINGS_COLLECTION).where(
        filter=FieldFilter("tenant_id", "==", tenant_id)
    )
    return [doc.to_dict() or {} for doc in query.stream()]
