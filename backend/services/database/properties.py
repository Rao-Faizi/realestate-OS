"""Firestore access for the `properties` collection (FTLD Ticket 5).

Split-document model: the public listing doc holds only fields any
tenant member may see. Negotiation data (minimum_acceptable_price)
and the RAG embedding vector live in properties/{id}/private/data,
which Firestore rules deny to every client — only the backend Admin
SDK reads it (FTLD 10.3.1: the hidden price is never serialized to
frontend interfaces).
"""

import logging
from datetime import datetime, timezone

from google.cloud.firestore_v1.base_query import FieldFilter

from services.database.firebase_admin import get_firestore

logger = logging.getLogger("realestate_os.properties")

PROPERTIES_COLLECTION = "properties"
PRIVATE_SUBCOLLECTION = "private"
PRIVATE_DOC_ID = "data"

VALID_STATUSES = ("Available", "Sold")
VALID_TYPES = ("Apartment", "House", "Villa", "Townhouse", "Plot", "Commercial")


def _read_private(property_id: str) -> dict:
    doc = (
        get_firestore()
        .collection(PROPERTIES_COLLECTION)
        .document(property_id)
        .collection(PRIVATE_SUBCOLLECTION)
        .document(PRIVATE_DOC_ID)
        .get()
    )
    return doc.to_dict() if doc.exists else {}


def create_property(
    *,
    tenant_id: str,
    title: str,
    price: float,
    location: str,
    property_type: str,
    size: str | None,
    image_url: str | None,
    minimum_acceptable_price: float | None,
    embedding: list[float] | None,
) -> str:
    """Persist a listing (public doc) and its private negotiation/RAG data."""
    db = get_firestore()
    doc_ref = db.collection(PROPERTIES_COLLECTION).document()
    public: dict = {
        "property_id": doc_ref.id,
        "tenant_id": tenant_id,
        "title": title,
        "price": price,
        "location": location,
        "type": property_type,
        "status": "Available",
        "created_at": datetime.now(timezone.utc),
    }
    if size:
        public["size"] = size
    if image_url:
        public["imageUrl"] = image_url
    doc_ref.set(public)
    doc_ref.collection(PRIVATE_SUBCOLLECTION).document(PRIVATE_DOC_ID).set(
        {
            "minimum_acceptable_price": minimum_acceptable_price,
            "embedding": embedding,
        }
    )
    logger.info("PROPERTY_CREATED tenant=%s property=%s", tenant_id, doc_ref.id)
    return doc_ref.id


def get_property(property_id: str) -> dict | None:
    """Fetch a public listing document by id."""
    doc = get_firestore().collection(PROPERTIES_COLLECTION).document(property_id).get()
    return doc.to_dict() if doc.exists else None


def get_property_for_negotiation(property_id: str) -> dict | None:
    """Public listing fields + hidden minimum for backend offer logic only.

    The minimum is NEVER passed to reply prompts or any API response
    (FTLD 10.3.1 / 10.3.2).
    """
    public = get_property(property_id)
    if public is None:
        return None
    private = _read_private(property_id)
    return {
        "property_id": property_id,
        "tenant_id": public.get("tenant_id"),
        "title": public.get("title"),
        "price": public.get("price"),
        "location": public.get("location"),
        "type": public.get("type"),
        "status": public.get("status"),
        "minimum_acceptable_price": private.get("minimum_acceptable_price"),
    }


def delete_property(property_id: str) -> bool:
    """Remove a listing and its private subdocument. Returns False if missing."""
    db = get_firestore()
    doc_ref = db.collection(PROPERTIES_COLLECTION).document(property_id)
    if not doc_ref.get().exists:
        return False
    private_ref = doc_ref.collection(PRIVATE_SUBCOLLECTION).document(PRIVATE_DOC_ID)
    private_ref.delete()
    doc_ref.delete()
    logger.info("PROPERTY_DELETED property=%s", property_id)
    return True


def set_property_status(property_id: str, status: str) -> None:
    get_firestore().collection(PROPERTIES_COLLECTION).document(property_id).update(
        {"status": status}
    )
    logger.info("PROPERTY_STATUS property=%s status=%s", property_id, status)


def update_property(
    *,
    property_id: str,
    title: str,
    price: float,
    location: str,
    property_type: str,
    size: str | None,
    image_url: str | None,
    update_image_url: bool,
    minimum_acceptable_price: float | None,
    update_minimum: bool,
    embedding: list[float] | None,
) -> None:
    """Update public listing fields and optionally private negotiation data."""
    db = get_firestore()
    doc_ref = db.collection(PROPERTIES_COLLECTION).document(property_id)
    update_data: dict = {
        "title": title,
        "price": price,
        "location": location,
        "type": property_type,
        "updated_at": datetime.now(timezone.utc),
    }
    if size:
        update_data["size"] = size
    else:
        update_data["size"] = None
    if update_image_url:
        update_data["imageUrl"] = image_url
    doc_ref.update(update_data)
    if update_minimum:
        doc_ref.collection(PRIVATE_SUBCOLLECTION).document(PRIVATE_DOC_ID).set(
            {"minimum_acceptable_price": minimum_acceptable_price}, merge=True
        )
    if embedding is not None:
        update_property_embedding(property_id, embedding)
    logger.info("PROPERTY_UPDATED property=%s", property_id)


def update_property_embedding(property_id: str, embedding: list[float]) -> None:
    (
        get_firestore()
        .collection(PROPERTIES_COLLECTION)
        .document(property_id)
        .collection(PRIVATE_SUBCOLLECTION)
        .document(PRIVATE_DOC_ID)
        .set({"embedding": embedding}, merge=True)
    )


def fetch_matching_candidates(tenant_id: str) -> list[dict]:
    """All NON-SOLD tenant listings with their embeddings, for RAG.

    Sold properties are excluded at the query layer so they can
    never reach the recommendation ranking (FTLD 5.3.3).
    """
    db = get_firestore()
    query = (
        db.collection(PROPERTIES_COLLECTION)
        .where("tenant_id", "==", tenant_id)
        .where("status", "==", "Available")
    )
    candidates: list[dict] = []
    for doc in query.stream():
        data = doc.to_dict() or {}
        private_data = _read_private(doc.id)
        candidates.append(
            {
                "property_id": doc.id,
                "title": data.get("title"),
                "price": data.get("price"),
                "location": data.get("location"),
                "type": data.get("type"),
                "embedding": private_data.get("embedding"),
            }
        )
    return candidates


def list_properties_for_tenant(tenant_id: str) -> list[dict]:
    """All tenant listings for Admin export (FTLD 14 — no embedding vectors)."""
    db = get_firestore()
    query = db.collection(PROPERTIES_COLLECTION).where(
        filter=FieldFilter("tenant_id", "==", tenant_id)
    )
    results: list[dict] = []
    for doc in query.stream():
        data = doc.to_dict() or {}
        private = _read_private(doc.id)
        results.append(
            {
                "property_id": doc.id,
                "tenant_id": data.get("tenant_id"),
                "title": data.get("title"),
                "price": data.get("price"),
                "location": data.get("location"),
                "type": data.get("type"),
                "status": data.get("status"),
                "minimum_acceptable_price": private.get("minimum_acceptable_price"),
                "created_at": data.get("created_at"),
                "updated_at": data.get("updated_at"),
            }
        )
    return results
