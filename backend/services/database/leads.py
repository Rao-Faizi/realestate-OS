"""Lead identity resolution and message persistence (FTLD 2.3.3).

`lead_id` is a system-generated Firestore Auto-ID — never the phone
number (TAD `leads` schema). Inbound messages are routed to the
currently active lead identity for a phone number via the composite
index (tenant_id, phone_number, is_active); shared-number identity
forks (SAD Section 5) create a fresh document instead of overwriting.

The Admin SDK bypasses Firestore Security Rules, so every query here
MUST be scoped by tenant_id in application code.
"""

import logging
from dataclasses import dataclass
from datetime import datetime, timezone

from google.cloud.firestore_v1.base_query import FieldFilter

from services.database.firebase_admin import get_firestore

logger = logging.getLogger("realestate_os.leads")

LEADS_COLLECTION = "leads"
MESSAGES_SUBCOLLECTION = "messages"
TENANTS_COLLECTION = "tenants"


@dataclass(frozen=True)
class ResolvedLead:
    lead_id: str
    tenant_id: str
    created: bool          # True if this webhook created a brand-new lead
    is_ai_paused: bool


def get_tenant(tenant_id: str) -> dict | None:
    """Fetch a tenant's configuration document."""
    db = get_firestore()
    doc = db.collection(TENANTS_COLLECTION).document(tenant_id).get()
    return doc.to_dict() if doc.exists else None


def list_leads_for_tenant(tenant_id: str) -> list[dict]:
    """All lead documents for a tenant (Admin export only)."""
    db = get_firestore()
    query = db.collection(LEADS_COLLECTION).where(
        filter=FieldFilter("tenant_id", "==", tenant_id)
    )
    return [doc.to_dict() or {} for doc in query.stream()]


def get_lead(lead_id: str) -> dict | None:
    """Fetch a full lead document by id."""
    db = get_firestore()
    doc = db.collection(LEADS_COLLECTION).document(lead_id).get()
    return doc.to_dict() if doc.exists else None


def update_lead_fields(lead_id: str, updates: dict) -> None:
    """Apply partial updates to a lead document (dot-notation keys allowed)."""
    if not updates:
        return
    db = get_firestore()
    db.collection(LEADS_COLLECTION).document(lead_id).update(updates)


def fork_lead_identity(
    *, old_lead_id: str, tenant_id: str, phone_number: str, new_name: str | None
) -> str:
    """Shared-phone identity fork (SAD Section 5, FTLD 3.3.5).

    Deactivates the current lead identity and creates a fresh document
    (new Auto-ID) for the new person on the same WhatsApp number. Both
    histories are preserved independently — nothing is overwritten.
    """
    db = get_firestore()
    now = datetime.now(timezone.utc)

    db.collection(LEADS_COLLECTION).document(old_lead_id).update({"is_active": False})

    doc_ref = db.collection(LEADS_COLLECTION).document()
    doc_ref.set(
        {
            "lead_id": doc_ref.id,
            "tenant_id": tenant_id,
            "phone_number": phone_number,
            "is_active": True,
            "assigned_agent_id": None,
            "contact_info": {"name": new_name, "phone": phone_number, "city": None},
            "intent": None,
            "budget": None,
            "classification": None,
            "pipeline_status": "New",
            "is_ai_paused": False,
            "is_urgent": False,
            "follow_up_stage": 0,
            "created_at": now,
            "last_contact_at": now,
        }
    )
    logger.info(
        "LEAD_IDENTITY_FORKED old=%s new=%s tenant=%s", old_lead_id, doc_ref.id, tenant_id
    )
    return doc_ref.id


def fetch_recent_messages(lead_id: str, limit: int = 20) -> list[dict]:
    """Return the lead's most recent transcript messages, oldest first."""
    db = get_firestore()
    docs = (
        db.collection(LEADS_COLLECTION)
        .document(lead_id)
        .collection(MESSAGES_SUBCOLLECTION)
        .order_by("timestamp", direction="DESCENDING")
        .limit(limit)
        .get()
    )
    return [doc.to_dict() for doc in reversed(list(docs))]


def find_tenant_by_phone_number_id(phone_number_id: str) -> str | None:
    """Map the receiving WhatsApp business number to its tenant."""
    db = get_firestore()
    docs = (
        db.collection(TENANTS_COLLECTION)
        .where(filter=FieldFilter("whatsapp_phone_id", "==", phone_number_id))
        .limit(1)
        .get()
    )
    if not docs:
        return None
    return docs[0].get("tenant_id")


def resolve_or_create_lead(
    *, tenant_id: str, phone_number: str, profile_name: str
) -> ResolvedLead:
    """Return the active lead for this phone number, creating one if absent."""
    db = get_firestore()
    now = datetime.now(timezone.utc)

    docs = (
        db.collection(LEADS_COLLECTION)
        .where(filter=FieldFilter("tenant_id", "==", tenant_id))
        .where(filter=FieldFilter("phone_number", "==", phone_number))
        .where(filter=FieldFilter("is_active", "==", True))
        .limit(1)
        .get()
    )

    if docs:
        doc = docs[0]
        # A customer reply restarts the inactivity clock and halts
        # any follow-up sequence in progress (FTLD 9.3.3).
        doc.reference.update({"last_contact_at": now, "follow_up_stage": 0})
        return ResolvedLead(
            lead_id=doc.id,
            tenant_id=tenant_id,
            created=False,
            is_ai_paused=bool(doc.get("is_ai_paused")),
        )

    doc_ref = db.collection(LEADS_COLLECTION).document()  # Auto-ID, never the phone number
    doc_ref.set(
        {
            "lead_id": doc_ref.id,
            "tenant_id": tenant_id,
            "phone_number": phone_number,
            "is_active": True,
            "assigned_agent_id": None,
            "contact_info": {"name": profile_name, "phone": phone_number, "city": None},
            "intent": None,
            "budget": None,
            "classification": None,
            "pipeline_status": "New",
            "is_ai_paused": False,
            "is_urgent": False,
            "follow_up_stage": 0,
            "created_at": now,
            "last_contact_at": now,
        }
    )
    logger.info("LEAD_CREATED lead_id=%s tenant=%s", doc_ref.id, tenant_id)
    return ResolvedLead(lead_id=doc_ref.id, tenant_id=tenant_id, created=True, is_ai_paused=False)


def fetch_follow_up_candidates(cutoff: datetime) -> list[dict]:
    """Active leads whose last real interaction is at/before `cutoff`.

    Only `is_active: true` identities are considered, so superseded
    identities on shared phone numbers are never re-engaged (FTLD
    9.2). Stage/pause/pipeline eligibility is evaluated by the policy
    module on the returned documents.
    """
    db = get_firestore()
    docs = (
        db.collection(LEADS_COLLECTION)
        .where(filter=FieldFilter("is_active", "==", True))
        .where(filter=FieldFilter("last_contact_at", "<=", cutoff))
        .get()
    )
    return [doc.to_dict() for doc in docs]


def store_message(
    *,
    lead_id: str,
    tenant_id: str,
    direction: str,           # "inbound" | "outbound"
    sender: str,              # "customer" | "ai" | "agent" | "system"
    message_type: str,
    body: str | None,
    wa_message_id: str | None = None,
    timestamp: datetime | None = None,
) -> str:
    """Append a message to the lead's chat transcript subcollection."""
    db = get_firestore()
    doc_ref = (
        db.collection(LEADS_COLLECTION)
        .document(lead_id)
        .collection(MESSAGES_SUBCOLLECTION)
        .document()
    )
    doc_ref.set(
        {
            "message_id": doc_ref.id,
            "tenant_id": tenant_id,
            "direction": direction,
            "sender": sender,
            "type": message_type,
            "body": body,
            "wa_message_id": wa_message_id,
            "timestamp": timestamp or datetime.now(timezone.utc),
        }
    )
    return doc_ref.id
