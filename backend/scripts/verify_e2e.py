"""One-off LangGraph E2E verification helpers (local dev)."""

from __future__ import annotations

import hashlib
import hmac
import json
import sys
import time
import os
from pathlib import Path

import httpx

# Allow imports from backend root when run as a script.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))


def diagnose_meta() -> dict:
    from core.config import get_settings

    settings = get_settings()
    url = (
        f"{settings.meta_graph_api_base_url.rstrip('/')}/{settings.meta_api_version}"
        f"/{settings.whatsapp_phone_number_id}"
    )
    response = httpx.get(
        url,
        params={"fields": "id,display_phone_number,verified_name"},
        headers={"Authorization": f"Bearer {settings.meta_graph_api_token}"},
        timeout=15,
    )
    payload: dict = {"status_code": response.status_code}
    try:
        body = response.json()
        if "error" in body:
            err = body["error"]
            payload.update(
                {
                    "error_type": err.get("type"),
                    "error_code": err.get("code"),
                    "error_subcode": err.get("error_subcode"),
                    "message": err.get("message"),
                }
            )
        else:
            payload["ok"] = True
            payload["id"] = body.get("id")
    except Exception as exc:
        payload["parse_error"] = str(exc)
    return payload


def seed_rag_listings() -> dict:
    from core.config import get_settings
    from services.ai_engine.engine import embed_text
    from services.ai_engine.matching import build_property_text
    from services.database.leads import find_tenant_by_phone_number_id
    from services.database.properties import (
        create_property,
        fetch_matching_candidates,
        get_property,
        list_properties_for_tenant,
        set_property_status,
        update_property,
        update_property_embedding,
    )

    settings = get_settings()
    tenant_id = find_tenant_by_phone_number_id(settings.whatsapp_phone_number_id)
    if not tenant_id:
        return {"error": "tenant_not_found_for_whatsapp_phone_id"}

    seeded: list[dict] = []
    listings = list_properties_for_tenant(tenant_id)

    samples = [
        {
            "title": "DHA Phase 6 Luxury Villa",
            "price": 120_000_000.0,
            "location": "DHA Phase 6, Karachi",
            "property_type": "Villa",
            "size": "500 sq yd",
            "minimum_acceptable_price": 110_000_000.0,
        },
        {
            "title": "Clifton Sea View Apartment",
            "price": 85_000_000.0,
            "location": "Clifton Block 4, Karachi",
            "property_type": "Apartment",
            "size": "2200 sq ft",
            "minimum_acceptable_price": 78_000_000.0,
        },
    ]

    for idx, sample in enumerate(samples):
        if idx < len(listings):
            prop_id = listings[idx]["property_id"]
            set_property_status(prop_id, "Available")
            text = build_property_text(
                title=sample["title"],
                price=sample["price"],
                location=sample["location"],
                property_type=sample["property_type"],
                size=sample["size"],
            )
            embedding = embed_text(text)
            update_property(
                property_id=prop_id,
                title=sample["title"],
                price=sample["price"],
                location=sample["location"],
                property_type=sample["property_type"],
                size=sample["size"],
                image_url=None,
                update_image_url=False,
                minimum_acceptable_price=sample["minimum_acceptable_price"],
                update_minimum=True,
                embedding=embedding,
            )
            action = "updated"
        else:
            text = build_property_text(
                title=sample["title"],
                price=sample["price"],
                location=sample["location"],
                property_type=sample["property_type"],
                size=sample["size"],
            )
            embedding = embed_text(text)
            prop_id = create_property(
                tenant_id=tenant_id,
                title=sample["title"],
                price=sample["price"],
                location=sample["location"],
                property_type=sample["property_type"],
                size=sample["size"],
                image_url=None,
                minimum_acceptable_price=sample["minimum_acceptable_price"],
                embedding=embedding,
            )
            action = "created"

        public = get_property(prop_id) or {}
        seeded.append(
            {
                "action": action,
                "property_id": prop_id,
                "status": public.get("status"),
                "embedding_dims": len(embedding) if embedding else 0,
            }
        )

    candidates = fetch_matching_candidates(tenant_id)
    return {
        "tenant_id": tenant_id,
        "seeded": seeded,
        "matching_candidates": len(candidates),
        "with_embeddings": sum(1 for c in candidates if c.get("embedding")),
    }


def sign_payload(raw_body: bytes, app_secret: str) -> str:
    digest = hmac.new(app_secret.encode(), raw_body, hashlib.sha256).hexdigest()
    return f"sha256={digest}"


def post_webhook_message(*, body_text: str, sender: str, message_id: str) -> dict:
    from core.config import get_settings
    from tests.test_parser import make_text_payload

    settings = get_settings()
    payload = make_text_payload(
        sender=sender,
        name="Ahmed Test",
        body=body_text,
        phone_number_id=settings.whatsapp_phone_number_id,
    )
    payload["entry"][0]["changes"][0]["value"]["messages"][0]["id"] = message_id
    raw = json.dumps(payload).encode()
    headers = {
        "Content-Type": "application/json",
        "X-Hub-Signature-256": sign_payload(raw, settings.meta_app_secret),
    }
    response = httpx.post(
        f"http://localhost:{os.environ.get('BACKEND_PORT', '8001')}/api/webhooks/whatsapp",
        content=raw,
        headers=headers,
        timeout=120,
    )
    return {"status_code": response.status_code, "body": response.text}


def wait_for_lead(sender: str, timeout_s: float = 90.0) -> dict | None:
    from services.database.firebase_admin import get_firestore
    from google.cloud.firestore_v1 import FieldFilter

    db = get_firestore()
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        docs = (
            db.collection("leads")
            .where(filter=FieldFilter("phone_number", "==", sender))
            .limit(1)
            .get()
        )
        if docs:
            lead_doc = docs[0]
            lead = lead_doc.to_dict() or {}
            msgs = list(
                lead_doc.reference.collection("messages")
                .order_by("timestamp")
                .limit(20)
                .stream()
            )
            lead["messages"] = [
                {
                    "direction": (m.to_dict() or {}).get("direction"),
                    "sender": (m.to_dict() or {}).get("sender"),
                    "body": ((m.to_dict() or {}).get("body") or "")[:120],
                }
                for m in msgs
            ]
            lead["lead_id"] = lead_doc.id
            return lead
        time.sleep(2)
    return None


def run_conversation(sender: str = "923001234567") -> dict:
    steps = [
        ("wamid.e2e.1", "Hi, I'm Ahmed from Karachi"),
        ("wamid.e2e.2", "I want to buy a villa, budget 12 crore"),
        ("wamid.e2e.3", "Show me options"),
    ]
    results = []
    for msg_id, text in steps:
        ack = post_webhook_message(body_text=text, sender=sender, message_id=msg_id)
        results.append({"sent": text, "ack": ack})
        time.sleep(12)
    lead = wait_for_lead(sender, timeout_s=120)
    return {"steps": results, "lead": lead}


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "all"
    if cmd == "meta":
        print(json.dumps(diagnose_meta(), indent=2))
    elif cmd == "seed":
        print(json.dumps(seed_rag_listings(), indent=2))
    elif cmd == "conversation":
        print(json.dumps(run_conversation(), indent=2, default=str))
    elif cmd == "all":
        print("=== META ===")
        print(json.dumps(diagnose_meta(), indent=2))
        print("=== SEED ===")
        print(json.dumps(seed_rag_listings(), indent=2))
    else:
        raise SystemExit(f"unknown command: {cmd}")
