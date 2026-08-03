"""RealEstate-OS backend entry point (FastAPI).

Shipped: health endpoint (Ticket 1), WhatsApp webhook gateway (Ticket 2).
CRM endpoints and the AI engine (Ticket 3) plug into this app later.
"""

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.control_plane import router as control_plane_router
from api.crm import router as crm_router
from api.tasks import router as tasks_router
from api.webhooks import router as webhooks_router
from core.config import get_settings
from middleware.super_admin_guard import SuperAdminGuardMiddleware

settings = get_settings()

logging.basicConfig(
    level=logging.DEBUG if settings.environment == "development" else logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)

app = FastAPI(
    title="RealEstate-OS Backend",
    version="0.1.0",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(SuperAdminGuardMiddleware)


app.include_router(webhooks_router)
app.include_router(crm_router)
app.include_router(tasks_router)
app.include_router(control_plane_router)


@app.get("/health")
def health() -> dict:
    """Public liveness + dependency probe metrics for monitoring dashboards."""
    from services.health.checks import run_system_health_checks

    return run_system_health_checks(settings)
