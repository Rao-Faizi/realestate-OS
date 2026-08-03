"""Write-once audit trail (TAD `audit_logs` collection, FTLD Ticket 15).

Ticket 1 ships the collection and this writer so that provisioning
actions are traceable from day one. Clients have no write path to
this collection under Firestore Security Rules; only this backend
(Admin SDK) appends entries.
"""

from datetime import datetime, timezone
from typing import Any

from google.cloud.firestore_v1.base_query import FieldFilter

from services.database.firebase_admin import get_firestore

AUDIT_COLLECTION = "audit_logs"
MAX_QUERY_LIMIT = 200


def write_audit_log(
    *,
    actor_id: str,
    actor_role: str,
    action_type: str,
    resource_type: str,
    result: str,
    tenant_id: str | None = None,
    resource_id: str | None = None,
    route_path: str = "",
    ip_address: str = "",
    metadata: dict[str, Any] | None = None,
) -> str:
    """Append an audit entry and return its log_id."""
    db = get_firestore()
    doc_ref = db.collection(AUDIT_COLLECTION).document()
    doc_ref.set(
        {
            "log_id": doc_ref.id,
            "tenant_id": tenant_id,
            "actor_id": actor_id,
            "actor_role": actor_role,
            "action_type": action_type,
            "resource_type": resource_type,
            "resource_id": resource_id,
            "route_path": route_path,
            "result": result,
            "ip_address": ip_address,
            "timestamp": datetime.now(timezone.utc),
            "metadata": metadata,
        }
    )
    return doc_ref.id


def _serialize_entry(data: dict) -> dict:
    """Convert Firestore timestamps to ISO strings for JSON responses."""
    out = dict(data)
    ts = out.get("timestamp")
    if isinstance(ts, datetime):
        out["timestamp"] = ts.astimezone(timezone.utc).isoformat()
    return out


def query_audit_logs(
    *,
    tenant_id: str,
    actor_id: str | None = None,
    action_type: str | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    limit: int = 100,
) -> list[dict]:
    """Filterable audit trail for compliance review (FTLD 15.3.4)."""
    db = get_firestore()
    query = db.collection(AUDIT_COLLECTION).where(
        filter=FieldFilter("tenant_id", "==", tenant_id)
    )
    if actor_id:
        query = query.where(filter=FieldFilter("actor_id", "==", actor_id))
    if action_type:
        query = query.where(filter=FieldFilter("action_type", "==", action_type))
    if start_date:
        query = query.where(filter=FieldFilter("timestamp", ">=", start_date))
    if end_date:
        query = query.where(filter=FieldFilter("timestamp", "<=", end_date))

    query = query.order_by("timestamp", direction="DESCENDING").limit(
        min(limit, MAX_QUERY_LIMIT)
    )
    return [_serialize_entry(doc.to_dict() or {}) for doc in query.stream()]
