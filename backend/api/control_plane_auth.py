"""Control Plane / Super Admin authentication (FTLD Ticket 15, SAD 2A).

The platform owner has no account in a tenant instance's Firebase Auth
pool. Control Plane callers authenticate with a shared secret header
injected at deploy time — never hardcoded (TAD Section 5).
"""

from fastapi import Header, HTTPException

from core.config import get_settings

CONTROL_PLANE_HEADER = "X-Control-Plane-Secret"
SUPER_ADMIN_ACTOR_ID = "CONTROL_PLANE"
SUPER_ADMIN_ROLE = "Super Admin"

NO_PERMISSION = (
    "You don't have permission to view this page. "
    "Please contact your company Admin if you need access."
)


def is_super_admin_request(secret: str | None) -> bool:
    """True when the request carries a valid Control Plane secret."""
    expected = get_settings().control_plane_api_secret
    if not expected or not secret:
        return False
    # Constant-time compare to avoid timing leaks on the secret.
    import hmac

    return hmac.compare_digest(secret.strip(), expected.strip())


def require_control_plane(
    x_control_plane_secret: str | None = Header(default=None, alias=CONTROL_PLANE_HEADER),
) -> None:
    """FastAPI dependency — reject requests without a valid Control Plane secret."""
    if not is_super_admin_request(x_control_plane_secret):
        raise HTTPException(status_code=403, detail=NO_PERMISSION)
