"""Firestore access for the `deals` collection (FTLD Ticket 11)."""

from __future__ import annotations

import logging
from datetime import datetime, timezone

from google.cloud.firestore_v1.base_query import FieldFilter

from services.database.firebase_admin import get_firestore
from services.deals.calculations import calculate_deal_amounts

logger = logging.getLogger("realestate_os.deals")

DEALS_COLLECTION = "deals"


def get_deal(deal_id: str) -> dict | None:
    doc = get_firestore().collection(DEALS_COLLECTION).document(deal_id).get()
    return doc.to_dict() if doc.exists else None


def get_deal_by_lead(lead_id: str) -> dict | None:
    db = get_firestore()
    query = db.collection(DEALS_COLLECTION).where(
        filter=FieldFilter("lead_id", "==", lead_id)
    ).limit(1)
    for doc in query.stream():
        return doc.to_dict()
    return None


def list_deals_for_tenant(tenant_id: str) -> list[dict]:
    db = get_firestore()
    query = (
        db.collection(DEALS_COLLECTION)
        .where(filter=FieldFilter("tenant_id", "==", tenant_id))
        .order_by("closed_at", direction="DESCENDING")
    )
    return [doc.to_dict() or {} for doc in query.stream()]


def create_deal(
    *,
    tenant_id: str,
    lead_id: str,
    lead_name: str,
    assigned_agent_id: str | None,
    final_sale_value: float,
    commission_percent: float,
    expenses: float,
    currency: str,
    created_by: str,
) -> str:
    """Persist a deal record and return its id."""
    commission_amount, net_profit = calculate_deal_amounts(
        final_sale_value=final_sale_value,
        commission_percent=commission_percent,
        expenses=expenses,
    )
    now = datetime.now(timezone.utc)
    db = get_firestore()
    doc_ref = db.collection(DEALS_COLLECTION).document()
    doc_ref.set(
        {
            "deal_id": doc_ref.id,
            "tenant_id": tenant_id,
            "lead_id": lead_id,
            "lead_name": lead_name,
            "assigned_agent_id": assigned_agent_id,
            "final_sale_value": final_sale_value,
            "commission_percent": commission_percent,
            "commission_amount": commission_amount,
            "expenses": expenses,
            "net_profit": net_profit,
            "currency": currency,
            "closed_at": now,
            "created_at": now,
            "created_by": created_by,
        }
    )
    logger.info("DEAL_CREATED tenant=%s lead=%s deal=%s", tenant_id, lead_id, doc_ref.id)
    return doc_ref.id
