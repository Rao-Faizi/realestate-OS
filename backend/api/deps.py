"""Shared FastAPI dependencies — Firebase ID-token authentication.

Every CRM endpoint requires a Bearer ID token minted by Firebase Auth
on the PWA. The token must carry the tenant_id and role custom claims
set by the provisioning pipeline (Ticket 1); anything else is
rejected. Error messages follow SAD Section 4 (no detail leakage).
"""

from dataclasses import dataclass
from typing import Annotated

from fastapi import Header, HTTPException
from firebase_admin import auth as fb_auth

from services.database.firebase_admin import get_app

VALID_ROLES = ("Admin", "Agent")


@dataclass(frozen=True)
class AuthedUser:
    uid: str
    tenant_id: str
    role: str

    @property
    def is_admin(self) -> bool:
        return self.role == "Admin"


def get_current_user(
    authorization: Annotated[str | None, Header()] = None,
) -> AuthedUser:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Authentication required.")

    token = authorization.removeprefix("Bearer ").strip()
    try:
        get_app()
        decoded = fb_auth.verify_id_token(token)
    except Exception:
        # Expired, malformed, revoked, wrong project — all collapse
        # into one generic message.
        raise HTTPException(status_code=401, detail="Invalid or expired credentials.")

    tenant_id = decoded.get("tenant_id")
    role = decoded.get("role")
    if not isinstance(tenant_id, str) or not tenant_id or role not in VALID_ROLES:
        # Authenticated but not provisioned through the invite-only
        # pipeline — no tenant context, no access.
        raise HTTPException(
            status_code=403,
            detail="You don't have permission to view this page. "
            "Please contact your company Admin if you need access.",
        )

    return AuthedUser(uid=decoded["uid"], tenant_id=tenant_id, role=role)
