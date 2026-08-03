"""Follow-up sweep (FTLD Ticket 9): one pass over inactive leads.

Invoked by the external cron scheduler through the tasks endpoint.
For every due lead the sweep generates a context-aware message,
delivers it over WhatsApp, appends it to the transcript, and bumps
`follow_up_stage`. Failed deliveries do NOT bump the stage, so they
retry on the next sweep.
"""

import logging
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from core.config import get_settings
from services.ai_engine.engine import generate_follow_up
from services.database.leads import (
    fetch_follow_up_candidates,
    get_tenant,
    store_message,
    update_lead_fields,
)
from services.follow_up.policy import next_due_stage
from services.whatsapp.client import send_text_message

logger = logging.getLogger("realestate_os.follow_up")


@dataclass(frozen=True)
class SweepResult:
    examined: int = 0
    sent: int = 0
    skipped: int = 0
    failed: int = 0


def run_follow_up_sweep(now: datetime | None = None) -> SweepResult:
    now = now or datetime.now(timezone.utc)
    intervals = get_settings().follow_up_intervals_list
    if not intervals:
        logger.warning("FOLLOW_UP_SWEEP_NO_INTERVALS")
        return SweepResult()

    # Nobody can be due before the shortest interval has elapsed.
    cutoff = now - timedelta(hours=min(intervals))
    candidates = fetch_follow_up_candidates(cutoff)

    examined = len(candidates)
    sent = skipped = failed = 0
    tenants: dict[str, dict] = {}

    for lead in candidates:
        stage = next_due_stage(lead, now=now, intervals_hours=intervals)
        if stage is None:
            skipped += 1
            continue

        tenant_id = lead.get("tenant_id") or ""
        if tenant_id not in tenants:
            tenants[tenant_id] = get_tenant(tenant_id) or {}

        text = generate_follow_up(tenants[tenant_id], lead, stage)
        wa_message_id = send_text_message(to=lead["phone_number"], body=text)
        if wa_message_id is None:
            # Delivery failure: leave the stage untouched so the next
            # sweep retries this exact follow-up.
            failed += 1
            continue

        store_message(
            lead_id=lead["lead_id"],
            tenant_id=tenant_id,
            direction="outbound",
            sender="ai",
            message_type="text",
            body=text,
            wa_message_id=wa_message_id,
        )
        # Advance the ladder WITHOUT touching last_contact_at — the
        # inactivity anchor stays on the last real interaction, so
        # the 3-day and 7-day marks measure from the same moment.
        update_lead_fields(
            lead["lead_id"],
            {"follow_up_stage": stage + 1, "last_follow_up_at": now},
        )
        logger.info(
            "FOLLOW_UP_SENT lead_id=%s stage=%s", lead["lead_id"], stage + 1
        )
        sent += 1

    logger.info(
        "FOLLOW_UP_SWEEP_DONE examined=%s sent=%s skipped=%s failed=%s",
        examined,
        sent,
        skipped,
        failed,
    )
    return SweepResult(examined=examined, sent=sent, skipped=skipped, failed=failed)
