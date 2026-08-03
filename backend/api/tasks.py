"""Scheduled task endpoints (FTLD Ticket 9).

Designed for an external scheduler (e.g. Google Cloud Scheduler)
hitting this instance's backend on a fixed cadence — hourly is
plenty for a 24h/3d/7d ladder. Authentication is a per-instance
shared secret from the environment (Zero-Hardcoding Mandate), sent
as the X-Cron-Secret header.
"""

import hmac
import logging
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel

from core.config import Settings, get_settings
from services.follow_up.sweep import run_follow_up_sweep
from services.backup.snapshot import run_weekly_backups

logger = logging.getLogger("realestate_os.tasks")

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


class SweepResponse(BaseModel):
    examined: int
    sent: int
    skipped: int
    failed: int


class BackupResponse(BaseModel):
    backups: list[dict]


@router.post("/follow-ups", response_model=SweepResponse)
def trigger_follow_up_sweep(
    settings: Annotated[Settings, Depends(get_settings)],
    x_cron_secret: Annotated[str | None, Header()] = None,
) -> SweepResponse:
    """Run one follow-up sweep over inactive leads (FTLD 9.2)."""
    _require_cron_secret(settings, x_cron_secret)

    result = run_follow_up_sweep()
    return SweepResponse(
        examined=result.examined,
        sent=result.sent,
        skipped=result.skipped,
        failed=result.failed,
    )


def _require_cron_secret(
    settings: Settings,
    x_cron_secret: str | None,
) -> None:
    if not settings.cron_secret:
        logger.error("CRON_TASK_REJECTED reason=cron_secret_unset")
        raise HTTPException(status_code=503, detail="Scheduler is not configured.")
    if not x_cron_secret or not hmac.compare_digest(
        x_cron_secret, settings.cron_secret
    ):
        raise HTTPException(status_code=401, detail="Authentication required.")


@router.post("/weekly-backup", response_model=BackupResponse)
def trigger_weekly_backup(
    settings: Annotated[Settings, Depends(get_settings)],
    x_cron_secret: Annotated[str | None, Header()] = None,
) -> BackupResponse:
    """Compress and store tenant snapshots in cloud storage (FTLD 14.3.3)."""
    _require_cron_secret(settings, x_cron_secret)
    if not settings.cloud_storage_bucket_name.strip():
        raise HTTPException(
            status_code=503,
            detail="Cloud storage bucket is not configured for backups.",
        )
    try:
        results = run_weekly_backups(settings)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    return BackupResponse(
        backups=[
            {
                "tenant_id": item.tenant_id,
                "object_path": item.object_path,
                "byte_size": item.byte_size,
            }
            for item in results
        ]
    )
