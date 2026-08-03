"""Shared tenant provisioning logic (FTLD 1 + 16)."""

from __future__ import annotations

import re
import uuid

from services.database.audit import write_audit_log
from services.database.firebase_admin import get_firestore

HEX_COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")


def slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or f"tenant-{uuid.uuid4().hex[:8]}"


def provision_tenant_record(
    *,
    tenant_id: str,
    company_name: str,
    timezone: str,
    currency: str,
    theme_primary: str,
    theme_secondary: str,
    whatsapp_phone_id: str = "",
) -> str:
    """Create the tenant document for this instance. Returns tenant_id."""
    if len(currency) != 3:
        raise ValueError("currency must be a 3-letter ISO 4217 code")
    for label, color in (("primary", theme_primary), ("secondary", theme_secondary)):
        if not HEX_COLOR.match(color):
            raise ValueError(f"{label} theme color must be hex like #4F46E5")

    db = get_firestore()
    doc_ref = db.collection("tenants").document(tenant_id)
    if doc_ref.get().exists:
        raise ValueError(f"tenant '{tenant_id}' already exists")

    doc_ref.set(
        {
            "tenant_id": tenant_id,
            "company_name": company_name,
            "theme_colors": {"primary": theme_primary, "secondary": theme_secondary},
            "timezone": timezone,
            "currency": currency.upper(),
            "whatsapp_phone_id": whatsapp_phone_id,
            "is_suspended": False,
        }
    )

    write_audit_log(
        actor_id="SYSTEM",
        actor_role="System",
        action_type="TENANT_PROVISIONED",
        resource_type="tenant_config",
        resource_id=tenant_id,
        tenant_id=tenant_id,
        route_path="scripts.provision_tenant",
        result="ALLOWED",
        metadata={"company_name": company_name},
    )
    return tenant_id
