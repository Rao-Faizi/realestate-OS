"""Control Plane endpoints (FTLD Ticket 15, SAD Section 2A).

These routes are authenticated with X-Control-Plane-Secret — not a
tenant Firebase JWT. They operate on tenant metadata only and never
expose chat transcripts or property listings.
"""

import logging
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request

from api.control_plane_auth import (
    SUPER_ADMIN_ACTOR_ID,
    SUPER_ADMIN_ROLE,
    require_control_plane,
)
from services.database.audit import write_audit_log
from services.database.tenants import get_tenant, suspend_tenant
from services.health.checks import run_system_health_checks

logger = logging.getLogger("realestate_os.control_plane")

router = APIRouter(prefix="/api/control-plane", tags=["control-plane"])

TENANT_GONE = "This record is no longer available or has been removed."


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else ""


@router.post("/tenants/{tenant_id}/suspend")
def suspend_tenant_instance(
    tenant_id: str,
    request: Request,
    _: Annotated[None, Depends(require_control_plane)],
) -> dict:
    """Suspend a tenant for billing enforcement (FTLD 15.3.1)."""
    if get_tenant(tenant_id) is None:
        raise HTTPException(status_code=404, detail=TENANT_GONE)
    if not suspend_tenant(tenant_id):
        raise HTTPException(status_code=404, detail=TENANT_GONE)

    write_audit_log(
        actor_id=SUPER_ADMIN_ACTOR_ID,
        actor_role=SUPER_ADMIN_ROLE,
        action_type="TENANT_SUSPENDED",
        resource_type="tenant_config",
        resource_id=tenant_id,
        tenant_id=tenant_id,
        route_path=request.url.path,
        result="ALLOWED",
        ip_address=_client_ip(request),
    )
    logger.info("TENANT_SUSPENDED tenant=%s", tenant_id)
    return {"tenant_id": tenant_id, "is_suspended": True}


@router.get("/system-health")
def system_health_control_plane(
    _: Annotated[None, Depends(require_control_plane)],
) -> dict:
    """Real-time dependency status (Control Plane read)."""
    return run_system_health_checks()


@router.post("/system-health/probe")
def system_health_probe_control_plane(
    _: Annotated[None, Depends(require_control_plane)],
) -> dict:
    """Force a fresh dependency probe (Control Plane)."""
    return run_system_health_checks()
