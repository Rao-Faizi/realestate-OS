"""Block Super Admin access to tenant operational data (FTLD 15.3.2).

The backend Admin SDK bypasses Firestore Security Rules, so this
middleware is the concrete enforcement layer for SAD Section 2A:
the platform owner must not read chat transcripts or property listings.
"""

import logging
import re

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from api.control_plane_auth import (
    CONTROL_PLANE_HEADER,
    SUPER_ADMIN_ACTOR_ID,
    SUPER_ADMIN_ROLE,
    is_super_admin_request,
)
from services.database.audit import write_audit_log

logger = logging.getLogger("realestate_os.super_admin_guard")

NO_PERMISSION = (
    "You don't have permission to view this page. "
    "Please contact your company Admin if you need access."
)

# Tenant-scoped operational routes the Control Plane must never reach.
_BLOCKED_PATTERNS: tuple[re.Pattern[str], ...] = (
    re.compile(r"^/api/crm/leads(?:/|$)"),
    re.compile(r"^/api/crm/properties(?:/|$)"),
    re.compile(r"^/api/crm/agents(?:/|$)"),
    re.compile(r"^/api/crm/deals(?:/|$)"),
    re.compile(r"^/api/crm/export(?:/|$)"),
    re.compile(r"^/api/crm/audit-logs(?:/|$)"),
)


def _is_blocked_path(path: str) -> bool:
    return any(p.search(path) for p in _BLOCKED_PATTERNS)


def _resource_type_for_path(path: str) -> str:
    if "/leads" in path:
        return "chat_transcript"
    if "/properties" in path:
        return "property"
    if "/deals" in path:
        return "deal"
    if "/agents" in path:
        return "user"
    if "/export" in path:
        return "lead"
    return "audit_log"


class SuperAdminGuardMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        secret = request.headers.get(CONTROL_PLANE_HEADER)
        if is_super_admin_request(secret) and _is_blocked_path(request.url.path):
            route = request.url.path
            write_audit_log(
                actor_id=SUPER_ADMIN_ACTOR_ID,
                actor_role=SUPER_ADMIN_ROLE,
                action_type="CHAT_ACCESS_BLOCKED",
                resource_type=_resource_type_for_path(route),
                result="BLOCKED",
                route_path=route,
                ip_address=request.client.host if request.client else "",
                metadata={"method": request.method},
            )
            logger.warning(
                "SUPER_ADMIN_BLOCKED method=%s path=%s",
                request.method,
                route,
            )
            return JSONResponse(status_code=403, content={"detail": NO_PERMISSION})
        return await call_next(request)
