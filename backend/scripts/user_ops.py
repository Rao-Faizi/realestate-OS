"""Invite-only user creation logic (FTLD 1 + 16)."""

from __future__ import annotations

import secrets

from firebase_admin import auth as admin_auth

from services.database.audit import write_audit_log
from services.database.firebase_admin import get_auth, get_firestore

VALID_ROLES = ("Admin", "Agent")


def create_user_record(
    *,
    tenant_id: str,
    email: str,
    role: str,
    password: str | None = None,
    inactive: bool = False,
) -> tuple[str, str | None]:
    """Create Firebase Auth user + profile. Returns (uid, reset_link|None)."""
    if role not in VALID_ROLES:
        raise ValueError(f"role must be one of {VALID_ROLES}")

    db = get_firestore()
    fb_auth = get_auth()

    tenant_doc = db.collection("tenants").document(tenant_id).get()
    if not tenant_doc.exists:
        raise ValueError(f"tenant '{tenant_id}' does not exist")

    user_password = password or secrets.token_urlsafe(32)
    try:
        user = fb_auth.create_user(
            email=email,
            password=user_password,
            disabled=inactive,
        )
    except admin_auth.EmailAlreadyExistsError as exc:
        raise ValueError(f"an account for {email} already exists") from exc

    fb_auth.set_custom_user_claims(user.uid, {"tenant_id": tenant_id, "role": role})
    db.collection("users").document(user.uid).set(
        {
            "user_id": user.uid,
            "tenant_id": tenant_id,
            "role": role,
            "email": email,
            "is_active": not inactive,
        }
    )

    write_audit_log(
        actor_id="SYSTEM",
        actor_role="System",
        action_type="USER_CREATED",
        resource_type="user",
        resource_id=user.uid,
        tenant_id=tenant_id,
        route_path="scripts.create_user",
        result="ALLOWED",
        metadata={"role": role},
    )

    reset_link = None if password else fb_auth.generate_password_reset_link(email)
    return user.uid, reset_link
