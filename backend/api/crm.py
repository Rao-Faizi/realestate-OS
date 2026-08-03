"""Internal CRM endpoints for the PWA (FTLD Tickets 5, 6).

The agent-send route is the only path by which a human message
reaches WhatsApp: the browser never holds Meta credentials
(FeSD 3.1.6) — it calls this endpoint with a Firebase ID token and
the backend performs the Meta API call and transcript write.

Property writes also live here (not in the browser) because saving a
listing generates its RAG embedding with the server-side Gemini key,
and the hidden minimum_acceptable_price must never transit any
client-readable document (FTLD 10.3.1).
"""

import io
import logging
import zipfile
from datetime import datetime, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field

from api.deps import AuthedUser, get_current_user
from api.control_plane_auth import CONTROL_PLANE_HEADER, is_super_admin_request
from services.ai_engine.engine import embed_text
from services.ai_engine.matching import build_property_text
from services.database.audit import query_audit_logs, write_audit_log
from services.database.deals import create_deal, get_deal_by_lead, list_deals_for_tenant
from services.database.leads import (
    get_lead,
    get_tenant,
    list_leads_for_tenant,
    store_message,
    update_lead_fields,
)
from services.database.meetings import list_meetings_for_tenant
from services.database.properties import (
    create_property,
    delete_property,
    get_property,
    set_property_status,
    update_property,
)
from services.database.users import get_user_profile, list_tenant_agents
from services.whatsapp.client import send_text_message
from core.config import get_settings
from services.deals.aggregation import aggregate_deals
from services.export.datasets import (
    VALID_DATASETS,
    collect_export_payload,
    dataset_to_csv,
    total_record_count,
)
from services.health.checks import run_system_health_checks
from services.notifications.health_alert import notify_system_health_alert
from services.team.metrics import build_agent_metrics
from services.database.tenants import get_tenant_latency_threshold, update_tenant_system_config
from scripts.user_ops import create_user_record

logger = logging.getLogger("realestate_os.crm")

router = APIRouter(prefix="/api/crm", tags=["crm"])

# SAD Section 4 message catalog.
RECORD_GONE = "This record is no longer available or has been removed."
NO_PERMISSION = (
    "You don't have permission to view this page. "
    "Please contact your company Admin if you need access."
)
DELIVERY_FAILED = "Message delivery delayed. Retrying..."


class SendMessageRequest(BaseModel):
    text: str = Field(min_length=1, max_length=4096)


class SendMessageResponse(BaseModel):
    message_id: str
    wa_message_id: str


def _authorize_lead_access(lead_id: str, user: AuthedUser) -> dict:
    """Fetch the lead and enforce tenant + assignment boundaries."""
    lead = get_lead(lead_id)
    # Tenant mismatch answers 404 (not 403) so lead ids from other
    # tenants are indistinguishable from deleted records.
    if lead is None or lead.get("tenant_id") != user.tenant_id:
        raise HTTPException(status_code=404, detail=RECORD_GONE)
    if not user.is_admin and lead.get("assigned_agent_id") != user.uid:
        raise HTTPException(status_code=403, detail=NO_PERMISSION)
    return lead


@router.post("/leads/{lead_id}/messages", response_model=SendMessageResponse)
def send_agent_message(
    lead_id: str,
    body: SendMessageRequest,
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> SendMessageResponse:
    """Deliver a manual agent message to the customer's WhatsApp (6.3.3)."""
    lead = _authorize_lead_access(lead_id, user)

    wa_message_id = send_text_message(to=lead["phone_number"], body=body.text)
    if wa_message_id is None:
        # The Meta failure is already logged in the standardized
        # format by the dispatcher; surface the FeSD warning text.
        raise HTTPException(status_code=502, detail=DELIVERY_FAILED)

    message_id = store_message(
        lead_id=lead_id,
        tenant_id=user.tenant_id,
        direction="outbound",
        sender="agent",
        message_type="text",
        body=body.text,
        wa_message_id=wa_message_id,
    )
    # A manual human interaction restarts the inactivity clock and
    # halts any automated follow-up sequence (FTLD 9.3.1/9.3.3).
    update_lead_fields(
        lead_id,
        {"last_contact_at": datetime.now(timezone.utc), "follow_up_stage": 0},
    )
    logger.info("AGENT_MESSAGE_SENT lead_id=%s agent=%s", lead_id, user.uid)
    return SendMessageResponse(message_id=message_id, wa_message_id=wa_message_id)


# ===================================================================
# Properties (FTLD Ticket 5)
# ===================================================================


class CreatePropertyRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    price: float = Field(gt=0)
    location: str = Field(min_length=1, max_length=200)
    type: Literal["Apartment", "House", "Villa", "Townhouse", "Plot", "Commercial"]
    size: str | None = Field(default=None, max_length=100)
    imageUrl: str | None = Field(default=None, max_length=2048)
    # Hidden negotiation floor (TAD schema). Optional at creation;
    # never returned by any API nor stored client-readable.
    minimum_acceptable_price: float | None = Field(default=None, gt=0)


class UpdatePropertyRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    price: float = Field(gt=0)
    location: str = Field(min_length=1, max_length=200)
    type: Literal["Apartment", "House", "Villa", "Townhouse", "Plot", "Commercial"]
    size: str | None = Field(default=None, max_length=100)
    imageUrl: str | None = Field(default=None, max_length=2048)
    minimum_acceptable_price: float | None = Field(default=None, gt=0)


class CreatePropertyResponse(BaseModel):
    property_id: str


class SetPropertyStatusRequest(BaseModel):
    status: Literal["Available", "Sold"]


def _require_admin(user: AuthedUser) -> None:
    if not user.is_admin:
        raise HTTPException(status_code=403, detail=NO_PERMISSION)


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else ""


def _audit(
    *,
    user: AuthedUser,
    action_type: str,
    resource_type: str,
    result: str,
    request: Request,
    resource_id: str | None = None,
    metadata: dict | None = None,
) -> None:
    write_audit_log(
        actor_id=user.uid,
        actor_role=user.role,
        action_type=action_type,
        resource_type=resource_type,
        resource_id=resource_id,
        tenant_id=user.tenant_id,
        route_path=request.url.path,
        result=result,
        ip_address=_client_ip(request),
        metadata=metadata,
    )


@router.post("/properties", response_model=CreatePropertyResponse)
def add_property(
    body: CreatePropertyRequest,
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> CreatePropertyResponse:
    """Create a listing and its RAG embedding (FTLD 5.3.1)."""
    _require_admin(user)
    if body.minimum_acceptable_price is not None and body.minimum_acceptable_price > body.price:
        raise HTTPException(
            status_code=422,
            detail="The minimum acceptable price cannot exceed the listing price.",
        )

    # Embedding may be None when the AI provider is not configured;
    # the listing still saves and matching falls back to budget rank.
    embedding = embed_text(
        build_property_text(
            title=body.title,
            location=body.location,
            property_type=body.type,
            price=body.price,
            size=body.size,
        )
    )
    property_id = create_property(
        tenant_id=user.tenant_id,
        title=body.title,
        price=body.price,
        location=body.location,
        property_type=body.type,
        size=body.size,
        image_url=body.imageUrl,
        minimum_acceptable_price=body.minimum_acceptable_price,
        embedding=embedding,
    )
    logger.info("PROPERTY_ADDED property=%s admin=%s", property_id, user.uid)
    _audit(
        user=user,
        action_type="PROPERTY_CREATE",
        resource_type="property",
        resource_id=property_id,
        result="ALLOWED",
        request=request,
        metadata={"title": body.title},
    )
    return CreatePropertyResponse(property_id=property_id)


@router.patch("/properties/{property_id}")
def edit_property(
    property_id: str,
    body: UpdatePropertyRequest,
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> dict:
    """Update listing details and refresh the RAG embedding (Admin only)."""
    _require_admin(user)
    listing = get_property(property_id)
    if listing is None or listing.get("tenant_id") != user.tenant_id:
        raise HTTPException(status_code=404, detail=RECORD_GONE)
    if body.minimum_acceptable_price is not None and body.minimum_acceptable_price > body.price:
        raise HTTPException(
            status_code=422,
            detail="The minimum acceptable price cannot exceed the listing price.",
        )

    embedding = embed_text(
        build_property_text(
            title=body.title,
            location=body.location,
            property_type=body.type,
            price=body.price,
            size=body.size,
        )
    )
    update_property(
        property_id=property_id,
        title=body.title,
        price=body.price,
        location=body.location,
        property_type=body.type,
        size=body.size,
        image_url=body.imageUrl,
        update_image_url="imageUrl" in body.model_fields_set,
        minimum_acceptable_price=body.minimum_acceptable_price,
        update_minimum=body.minimum_acceptable_price is not None,
        embedding=embedding,
    )
    _audit(
        user=user,
        action_type="PROPERTY_UPDATE",
        resource_type="property",
        resource_id=property_id,
        result="ALLOWED",
        request=request,
        metadata={"title": body.title},
    )
    return {"property_id": property_id, "updated": True}


@router.patch("/properties/{property_id}/status")
def change_property_status(
    property_id: str,
    body: SetPropertyStatusRequest,
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> dict:
    """Mark a listing Available/Sold. Sold listings are excluded from
    AI recommendations at the retrieval layer (FTLD 5.3.3)."""
    _require_admin(user)
    listing = get_property(property_id)
    if listing is None or listing.get("tenant_id") != user.tenant_id:
        raise HTTPException(status_code=404, detail=RECORD_GONE)
    set_property_status(property_id, body.status)
    _audit(
        user=user,
        action_type="PROPERTY_STATUS_CHANGE",
        resource_type="property",
        resource_id=property_id,
        result="ALLOWED",
        request=request,
        metadata={"status": body.status},
    )
    return {"property_id": property_id, "status": body.status}


@router.delete("/properties/{property_id}")
def remove_property(
    property_id: str,
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> dict:
    """Delete a listing (Admin only — FTLD 15.3.1 privileged action)."""
    _require_admin(user)
    listing = get_property(property_id)
    if listing is None or listing.get("tenant_id") != user.tenant_id:
        raise HTTPException(status_code=404, detail=RECORD_GONE)
    delete_property(property_id)
    _audit(
        user=user,
        action_type="PROPERTY_DELETE",
        resource_type="property",
        resource_id=property_id,
        result="ALLOWED",
        request=request,
        metadata={"title": listing.get("title")},
    )
    return {"property_id": property_id, "deleted": True}


# ===================================================================
# Deals & Revenue (FTLD Ticket 11)
# ===================================================================

CLOSED_WON_STATUS = "Closed"
DEAL_ALREADY_EXISTS = "This lead already has a deal record."
LEAD_NOT_CLOSED = "Only closed-won leads can be converted into a deal."


class CreateDealRequest(BaseModel):
    lead_id: str = Field(min_length=1)
    final_sale_value: float = Field(gt=0)
    commission_percent: float = Field(gt=0, le=100)
    expenses: float = Field(ge=0)


class CreateDealResponse(BaseModel):
    deal_id: str


class DealRecord(BaseModel):
    deal_id: str
    tenant_id: str
    lead_id: str
    lead_name: str
    assigned_agent_id: str | None = None
    final_sale_value: float
    commission_percent: float
    commission_amount: float
    expenses: float
    net_profit: float
    currency: str
    closed_at: str | None = None
    created_at: str | None = None


class DealListResponse(BaseModel):
    deals: list[DealRecord]


class DealPeriodBucket(BaseModel):
    period: str
    commission_amount: float
    net_profit: float
    deal_count: int


class DealSummaryResponse(BaseModel):
    period_type: str
    total_commission: float
    total_net_profit: float
    total_sale_value: float
    deal_count: int
    currency: str
    periods: list[DealPeriodBucket]


def _serialize_deal(data: dict) -> DealRecord:
    out = dict(data)
    for key in ("closed_at", "created_at"):
        ts = out.get(key)
        if isinstance(ts, datetime):
            out[key] = ts.astimezone(timezone.utc).isoformat()
    return DealRecord(**out)


@router.post("/deals", response_model=CreateDealResponse)
def convert_lead_to_deal(
    body: CreateDealRequest,
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> CreateDealResponse:
    """Convert a closed-won lead into a structured deal (FTLD 11.3.1)."""
    _require_admin(user)
    lead = get_lead(body.lead_id)
    if lead is None or lead.get("tenant_id") != user.tenant_id:
        raise HTTPException(status_code=404, detail=RECORD_GONE)
    if lead.get("pipeline_status") != CLOSED_WON_STATUS:
        raise HTTPException(status_code=422, detail=LEAD_NOT_CLOSED)
    if get_deal_by_lead(body.lead_id) is not None or lead.get("deal_id"):
        raise HTTPException(status_code=409, detail=DEAL_ALREADY_EXISTS)

    tenant = get_tenant(user.tenant_id) or {}
    currency = str(tenant.get("currency") or "USD")
    contact = lead.get("contact_info") or {}
    lead_name = contact.get("name") or lead.get("phone_number") or body.lead_id

    deal_id = create_deal(
        tenant_id=user.tenant_id,
        lead_id=body.lead_id,
        lead_name=str(lead_name),
        assigned_agent_id=lead.get("assigned_agent_id"),
        final_sale_value=body.final_sale_value,
        commission_percent=body.commission_percent,
        expenses=body.expenses,
        currency=currency,
        created_by=user.uid,
    )
    update_lead_fields(body.lead_id, {"deal_id": deal_id, "closed_outcome": "Won"})
    _audit(
        user=user,
        action_type="DEAL_CREATED",
        resource_type="deal",
        resource_id=deal_id,
        result="ALLOWED",
        request=request,
        metadata={"lead_id": body.lead_id, "net_profit": "calculated"},
    )
    return CreateDealResponse(deal_id=deal_id)


@router.get("/deals", response_model=DealListResponse)
def list_deals(
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> DealListResponse:
    """List tenant deal records (Admin only)."""
    _require_admin(user)
    deals = [_serialize_deal(d) for d in list_deals_for_tenant(user.tenant_id)]
    return DealListResponse(deals=deals)


@router.get("/deals/summary", response_model=DealSummaryResponse)
def deal_summary(
    user: Annotated[AuthedUser, Depends(get_current_user)],
    period: Annotated[Literal["monthly", "quarterly"], Query()] = "monthly",
) -> DealSummaryResponse:
    """Aggregated revenue report in tenant currency (FTLD 11.3.3)."""
    _require_admin(user)
    tenant = get_tenant(user.tenant_id) or {}
    currency = str(tenant.get("currency") or "USD")
    summary = aggregate_deals(list_deals_for_tenant(user.tenant_id), period=period)
    return DealSummaryResponse(currency=currency, **summary)


# ===================================================================
# Team management (FTLD Ticket 12)
# ===================================================================

INVALID_AGENT = "The selected agent is not active in your workspace."


class InviteAgentRequest(BaseModel):
    email: str = Field(min_length=3)
    password: str | None = Field(default=None, min_length=8, max_length=128)


class InviteAgentResponse(BaseModel):
    user_id: str
    email: str
    password_reset_link: str | None = None


class AgentMetrics(BaseModel):
    user_id: str
    email: str | None = None
    is_active: bool = True
    assigned_leads: int
    meetings_booked: int
    deals_closed: int
    revenue_generated: float


class TeamAgentsResponse(BaseModel):
    agents: list[AgentMetrics]
    currency: str


class AssignLeadRequest(BaseModel):
    assigned_agent_id: str | None = None


@router.post("/agents/invite", response_model=InviteAgentResponse)
def invite_agent(
    body: InviteAgentRequest,
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> InviteAgentResponse:
    """Invite a new Agent via email (FTLD 12.3.1)."""
    _require_admin(user)
    try:
        uid, reset_link = create_user_record(
            tenant_id=user.tenant_id,
            email=body.email.strip().lower(),
            role="Agent",
            password=body.password,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    _audit(
        user=user,
        action_type="AGENT_INVITED",
        resource_type="user",
        resource_id=uid,
        result="ALLOWED",
        request=request,
        metadata={"email": body.email},
    )
    return InviteAgentResponse(
        user_id=uid,
        email=body.email.strip().lower(),
        password_reset_link=reset_link,
    )


@router.get("/agents", response_model=TeamAgentsResponse)
def list_team_agents(
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> TeamAgentsResponse:
    """Agent roster with performance metrics (FTLD 12.3.2)."""
    _require_admin(user)
    tenant = get_tenant(user.tenant_id) or {}
    currency = str(tenant.get("currency") or "USD")
    agents = list_tenant_agents(user.tenant_id)
    metrics = build_agent_metrics(
        agents=agents,
        leads=list_leads_for_tenant(user.tenant_id),
        meetings=list_meetings_for_tenant(user.tenant_id),
        deals=list_deals_for_tenant(user.tenant_id),
    )
    return TeamAgentsResponse(
        agents=[AgentMetrics(**row) for row in metrics],
        currency=currency,
    )


@router.patch("/leads/{lead_id}/assignment")
def assign_lead_agent(
    lead_id: str,
    body: AssignLeadRequest,
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> dict:
    """Route a lead to a specific Agent (FTLD 12.2)."""
    _require_admin(user)
    lead = get_lead(lead_id)
    if lead is None or lead.get("tenant_id") != user.tenant_id:
        raise HTTPException(status_code=404, detail=RECORD_GONE)

    agent_id = body.assigned_agent_id
    if agent_id:
        profile = get_user_profile(agent_id)
        if (
            profile is None
            or profile.get("tenant_id") != user.tenant_id
            or profile.get("role") != "Agent"
            or not profile.get("is_active", True)
        ):
            raise HTTPException(status_code=422, detail=INVALID_AGENT)

    update_lead_fields(lead_id, {"assigned_agent_id": agent_id})
    _audit(
        user=user,
        action_type="LEAD_ASSIGNED",
        resource_type="lead",
        resource_id=lead_id,
        result="ALLOWED",
        request=request,
        metadata={"assigned_agent_id": agent_id},
    )
    return {"lead_id": lead_id, "assigned_agent_id": agent_id}


# ===================================================================
# Audit trail (FTLD Ticket 15)
# ===================================================================


class AuditLoginResponse(BaseModel):
    logged: bool


@router.post("/audit/login", response_model=AuditLoginResponse)
def record_login(
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> AuditLoginResponse:
    """Record a successful PWA login (FTLD 15.3.1)."""
    _audit(
        user=user,
        action_type="LOGIN",
        resource_type="user",
        resource_id=user.uid,
        result="ALLOWED",
        request=request,
    )
    return AuditLoginResponse(logged=True)


class AuditLogEntry(BaseModel):
    log_id: str | None = None
    tenant_id: str | None = None
    actor_id: str | None = None
    actor_role: str | None = None
    action_type: str | None = None
    resource_type: str | None = None
    resource_id: str | None = None
    route_path: str | None = None
    result: str | None = None
    ip_address: str | None = None
    timestamp: str | None = None
    metadata: dict | None = None


class AuditLogListResponse(BaseModel):
    entries: list[AuditLogEntry]


@router.get("/audit-logs", response_model=AuditLogListResponse)
def list_audit_logs(
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
    actor_id: Annotated[str | None, Query()] = None,
    action_type: Annotated[str | None, Query()] = None,
    start_date: Annotated[str | None, Query(description="ISO-8601 UTC")] = None,
    end_date: Annotated[str | None, Query(description="ISO-8601 UTC")] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 100,
) -> AuditLogListResponse:
    """Compliance audit trail with filters (FTLD 15.3.4)."""
    _require_admin(user)

    def parse_iso(value: str | None) -> datetime | None:
        if not value:
            return None
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=timezone.utc)
            return parsed
        except ValueError as exc:
            raise HTTPException(status_code=422, detail="Invalid date format.") from exc

    entries = query_audit_logs(
        tenant_id=user.tenant_id,
        actor_id=actor_id,
        action_type=action_type,
        start_date=parse_iso(start_date),
        end_date=parse_iso(end_date),
        limit=limit,
    )
    _audit(
        user=user,
        action_type="AUDIT_LOG_QUERY",
        resource_type="audit_log",
        result="ALLOWED",
        request=request,
        metadata={
            "actor_id_filter": actor_id,
            "action_type_filter": action_type,
            "count": len(entries),
        },
    )
    return AuditLogListResponse(entries=entries)


@router.post("/export/leads")
def export_leads_csv(
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
):
    """Export tenant leads as CSV (legacy route — prefer POST /export)."""
    return _export_datasets(
        request=request,
        user=user,
        datasets=["leads"],
        export_format="csv",
    )


class ExportRequest(BaseModel):
    datasets: list[Literal["leads", "properties", "deals"]] = Field(min_length=1)
    format: Literal["csv", "json"] = "csv"


class ExportJsonResponse(BaseModel):
    tenant_id: str
    datasets: dict[str, list[dict]]


def _export_datasets(
    *,
    request: Request,
    user: AuthedUser,
    datasets: list[Literal["leads", "properties", "deals"]],
    export_format: Literal["csv", "json"],
):
    from fastapi.responses import JSONResponse, StreamingResponse

    _require_admin(user)
    invalid = [name for name in datasets if name not in VALID_DATASETS]
    if invalid:
        raise HTTPException(status_code=422, detail=f"Unknown datasets: {', '.join(invalid)}")

    payload = collect_export_payload(user.tenant_id, datasets)
    record_count = total_record_count(payload)
    _audit(
        user=user,
        action_type="DATA_EXPORT",
        resource_type="lead",
        result="ALLOWED",
        request=request,
        metadata={
            "format": export_format,
            "datasets": datasets,
            "record_count": record_count,
        },
    )

    if export_format == "json":
        return JSONResponse(
            ExportJsonResponse(
                tenant_id=user.tenant_id,
                datasets=payload,
            ).model_dump()
        )

    stamp = datetime.now(timezone.utc).strftime("%Y%m%d")
    if len(datasets) == 1:
        name = datasets[0]
        csv_text = dataset_to_csv(payload[name])
        filename = f"{name}-{user.tenant_id}-{stamp}.csv"
        return StreamingResponse(
            iter([csv_text]),
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, mode="w", compression=zipfile.ZIP_DEFLATED) as archive:
        for name in datasets:
            archive.writestr(
                f"{name}-{user.tenant_id}-{stamp}.csv",
                dataset_to_csv(payload[name]),
            )
    zip_buffer.seek(0)
    filename = f"export-{user.tenant_id}-{stamp}.zip"
    return StreamingResponse(
        iter([zip_buffer.getvalue()]),
        media_type="application/zip",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/export")
def export_datasets(
    body: ExportRequest,
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
):
    """Export selected datasets as CSV or JSON (FTLD Ticket 14)."""
    return _export_datasets(
        request=request,
        user=user,
        datasets=body.datasets,
        export_format=body.format,
    )


# --- System Health (tenant Admin + Agent RBAC) --------------------------


def _health_payload_for_tenant(tenant_id: str, *, force_history: bool = False) -> dict:
    cfg = get_settings()
    threshold = get_tenant_latency_threshold(tenant_id, cfg.latency_threshold_ms)
    return run_system_health_checks(
        cfg,
        latency_threshold_ms=threshold,
        record_history=True,
        force_history=force_history,
    )


def _require_control_plane_secret(request: Request) -> None:
    secret = request.headers.get(CONTROL_PLANE_HEADER)
    if not is_super_admin_request(secret):
        raise HTTPException(status_code=403, detail=NO_PERMISSION)


@router.get("/system-status")
def get_system_status(
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> dict:
    """Real-time dependency health for Admin and Agent dashboards."""
    return _health_payload_for_tenant(user.tenant_id)


class HealthAlertRequest(BaseModel):
    service_name: str | None = None
    message: str = Field(default="", max_length=2000)
    overall_status: str = Field(default="degraded", max_length=32)


@router.post("/system-health/alerts")
def create_health_alert(
    body: HealthAlertRequest,
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> dict:
    """Agent (or Admin) notifies tenant Admins of a degraded/down service."""
    count = notify_system_health_alert(
        tenant_id=user.tenant_id,
        actor_id=user.uid,
        actor_role=user.role,
        service_name=body.service_name,
        message=body.message,
        overall_status=body.overall_status,
    )
    _audit(
        user=user,
        action_type="SYSTEM_HEALTH_ALERT",
        resource_type="system_health",
        result="ALLOWED",
        request=request,
        metadata={
            "service_name": body.service_name,
            "overall_status": body.overall_status,
            "admin_recipients": count,
        },
    )
    return {"sent": count}


class SystemConfigUpdate(BaseModel):
    latency_threshold_ms: int = Field(ge=100, le=5000)


@router.patch("/system-config")
def update_system_config(
    body: SystemConfigUpdate,
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> dict:
    """Admin updates health thresholds — requires Control Plane secret header."""
    _require_admin(user)
    _require_control_plane_secret(request)
    if not update_tenant_system_config(
        user.tenant_id,
        {"latency_threshold_ms": body.latency_threshold_ms},
    ):
        raise HTTPException(status_code=404, detail=RECORD_GONE)
    _audit(
        user=user,
        action_type="SYSTEM_CONFIG_UPDATED",
        resource_type="system_health",
        result="ALLOWED",
        request=request,
        metadata={"latency_threshold_ms": body.latency_threshold_ms},
    )
    return {"latency_threshold_ms": body.latency_threshold_ms}


@router.post("/system-health/probe")
def rerun_health_probe(
    request: Request,
    user: Annotated[AuthedUser, Depends(get_current_user)],
) -> dict:
    """Admin triggers an immediate re-probe — requires Control Plane secret."""
    _require_admin(user)
    _require_control_plane_secret(request)
    payload = _health_payload_for_tenant(user.tenant_id, force_history=True)
    _audit(
        user=user,
        action_type="SYSTEM_HEALTH_PROBE",
        resource_type="system_health",
        result="ALLOWED",
        request=request,
        metadata={"overall_status": payload.get("overall_status")},
    )
    return payload
