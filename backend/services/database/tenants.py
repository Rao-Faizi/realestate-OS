"""Tenant configuration helpers (Control Plane operations, Ticket 15)."""

from datetime import datetime, timezone

from services.database.firebase_admin import get_firestore

TENANTS_COLLECTION = "tenants"


def get_tenant(tenant_id: str) -> dict | None:
    doc = get_firestore().collection(TENANTS_COLLECTION).document(tenant_id).get()
    return doc.to_dict() if doc.exists else None


def get_firestore_tenant_ids() -> list[str]:
    """List tenant document ids in this instance."""
    db = get_firestore()
    return [doc.id for doc in db.collection(TENANTS_COLLECTION).stream()]


def suspend_tenant(tenant_id: str) -> bool:
    """Mark a tenant suspended (Control Plane billing enforcement)."""
    db = get_firestore()
    doc_ref = db.collection(TENANTS_COLLECTION).document(tenant_id)
    if not doc_ref.get().exists:
        return False
    doc_ref.update(
        {
            "is_suspended": True,
            "suspended_at": datetime.now(timezone.utc),
        }
    )
    return True


def update_tenant_system_config(tenant_id: str, updates: dict) -> bool:
    """Merge system_config fields on the tenant document."""
    db = get_firestore()
    doc_ref = db.collection(TENANTS_COLLECTION).document(tenant_id)
    if not doc_ref.get().exists:
        return False
    patch = {f"system_config.{key}": value for key, value in updates.items()}
    doc_ref.update(patch)
    return True


def get_tenant_latency_threshold(tenant_id: str, default: int) -> int:
    tenant = get_tenant(tenant_id) or {}
    config = tenant.get("system_config") or {}
    value = config.get("latency_threshold_ms")
    if isinstance(value, int) and value > 0:
        return value
    if isinstance(value, float) and value > 0:
        return int(value)
    return default
