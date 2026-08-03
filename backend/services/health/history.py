"""Rolling health snapshot history for 24h uptime charts (tenant dashboard)."""

from __future__ import annotations

import logging
import time
from typing import Any

from services.database.firebase_admin import get_firestore

logger = logging.getLogger("realestate_os.health.history")

_COLLECTION = "_system_health"
_SNAPSHOT_DOC = "snapshots"
_MIN_INTERVAL_SEC = 300  # throttle automatic polls to one write / 5 min
_MAX_STORED = 288  # 24h at 5-minute intervals
_MAX_RETURNED = 48  # keep API payloads light


def _snapshot_doc():
    return get_firestore().collection(_COLLECTION).document(_SNAPSHOT_DOC)


def _compact_entry(payload: dict) -> dict:
    return {
        "checked_at": payload.get("checked_at", time.time()),
        "overall_ui_level": payload.get("overall_ui_level", "green"),
        "uptime_percent": payload.get("uptime_percent", 100.0),
        "overall_status": payload.get("overall_status", "healthy"),
    }


def record_health_snapshot(payload: dict, *, force: bool = False) -> None:
    """Append a probe snapshot when interval elapsed or force=True (manual probe)."""
    try:
        doc_ref = _snapshot_doc()
        snap = doc_ref.get()
        data = snap.to_dict() if snap.exists else {}
        entries: list[dict[str, Any]] = list(data.get("entries") or [])

        now = float(payload.get("checked_at") or time.time())
        if entries and not force:
            last_at = float(entries[-1].get("checked_at") or 0)
            if now - last_at < _MIN_INTERVAL_SEC:
                return

        entries.append(_compact_entry(payload))
        if len(entries) > _MAX_STORED:
            entries = entries[-_MAX_STORED:]

        doc_ref.set({"entries": entries, "updated_at": time.time()}, merge=True)
    except Exception as exc:
        logger.warning("Could not persist health snapshot: %s", exc)


def get_health_history(limit: int = _MAX_RETURNED) -> list[dict]:
    """Return recent snapshots oldest-first for chart rendering."""
    try:
        snap = _snapshot_doc().get()
        if not snap.exists:
            return []
        entries = snap.to_dict().get("entries") or []
        if not isinstance(entries, list):
            return []
        trimmed = entries[-limit:]
        return [_compact_entry(e) for e in trimmed if isinstance(e, dict)]
    except Exception as exc:
        logger.warning("Could not read health history: %s", exc)
        return []


def compute_uptime_24h(history: list[dict], *, fallback: float) -> float:
    """Share of snapshots in the last 24h with green overall_ui_level."""
    if not history:
        return fallback
    cutoff = time.time() - 86_400
    recent = [h for h in history if float(h.get("checked_at") or 0) >= cutoff]
    if not recent:
        recent = history
    green = sum(1 for h in recent if h.get("overall_ui_level") == "green")
    return round(green / len(recent) * 100, 1)
