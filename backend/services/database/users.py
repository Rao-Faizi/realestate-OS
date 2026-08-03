"""Firestore access for the `users` collection (FTLD Ticket 12)."""

from google.cloud.firestore_v1.base_query import FieldFilter

from services.database.firebase_admin import get_firestore

USERS_COLLECTION = "users"


def list_tenant_agents(tenant_id: str) -> list[dict]:
    """All Agent profiles in a tenant."""
    db = get_firestore()
    query = (
        db.collection(USERS_COLLECTION)
        .where(filter=FieldFilter("tenant_id", "==", tenant_id))
        .where(filter=FieldFilter("role", "==", "Agent"))
    )
    return [doc.to_dict() or {} for doc in query.stream()]


def get_user_profile(user_id: str) -> dict | None:
    doc = get_firestore().collection(USERS_COLLECTION).document(user_id).get()
    return doc.to_dict() if doc.exists else None
