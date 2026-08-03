"""External dependency health probes (FTLD Ticket 13).

Pings Meta Graph API, the configured LLM provider, and Firestore read/write
latency so the Control Plane can surface green/red status indicators.
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass
from enum import Enum

import httpx

from core.config import Settings, get_settings
from services.database.firebase_admin import get_firestore
from services.health.history import (
    compute_uptime_24h,
    get_health_history,
    record_health_snapshot,
)

logger = logging.getLogger("realestate_os.health")

_HEALTH_COLLECTION = "_system_health"
_PROBE_DOC = "latency_probe"
_GEMINI_MODELS_BASE = "https://generativelanguage.googleapis.com/v1beta/models"


class HealthStatus(str, Enum):
    HEALTHY = "healthy"
    DEGRADED = "degraded"
    UNHEALTHY = "unhealthy"


@dataclass(frozen=True)
class ServiceCheck:
    name: str
    label: str
    status: HealthStatus
    latency_ms: float | None
    message: str
    latency_warning: bool = False

    def ui_level(self) -> str:
        """Map probe result to dashboard color tier (green / yellow / red)."""
        if self.status == HealthStatus.UNHEALTHY:
            return "red"
        if self.latency_ms is None:
            return "yellow" if self.status == HealthStatus.DEGRADED else "green"
        if self.latency_ms > 500:
            return "red"
        if self.latency_ms >= 200:
            return "yellow"
        return "green"

    def uptime_percent(self) -> float:
        """Health score for this component (100 = fully up)."""
        if self.status == HealthStatus.UNHEALTHY:
            return 0.0
        if self.status == HealthStatus.DEGRADED:
            return 50.0
        return 100.0

    def as_dict(self) -> dict:
        return {
            "name": self.name,
            "label": self.label,
            "status": self.status.value,
            "ui_level": self.ui_level(),
            "latency_ms": round(self.latency_ms, 1) if self.latency_ms is not None else None,
            "uptime_percent": self.uptime_percent(),
            "message": self.message,
            "latency_warning": self.latency_warning,
        }


def _elapsed_ms(start: float) -> float:
    return (time.perf_counter() - start) * 1000


def check_meta_graph_api(settings: Settings, *, timeout: float) -> ServiceCheck:
    """FTLD 13.3.1 — red on 5xx or timeout."""
    label = "Meta Graph API"
    phone_id = settings.whatsapp_phone_number_id.strip()
    token = settings.meta_graph_api_token.strip()
    if not phone_id or not token:
        return ServiceCheck(
            name="meta_graph_api",
            label=label,
            status=HealthStatus.DEGRADED,
            latency_ms=None,
            message="WhatsApp credentials are not configured for this instance.",
        )

    url = (
        f"{settings.meta_graph_api_base_url.rstrip('/')}/{settings.meta_api_version}"
        f"/{phone_id}"
    )
    params = {"fields": "id"}
    headers = {"Authorization": f"Bearer {token}"}
    start = time.perf_counter()
    try:
        response = httpx.get(url, params=params, headers=headers, timeout=timeout)
        latency = _elapsed_ms(start)
    except httpx.TimeoutException:
        return ServiceCheck(
            name="meta_graph_api",
            label=label,
            status=HealthStatus.UNHEALTHY,
            latency_ms=_elapsed_ms(start),
            message="Meta Graph API request timed out.",
        )
    except httpx.HTTPError as exc:
        return ServiceCheck(
            name="meta_graph_api",
            label=label,
            status=HealthStatus.UNHEALTHY,
            latency_ms=_elapsed_ms(start),
            message=f"Meta Graph API network error: {exc}",
        )

    if response.status_code >= 500:
        return ServiceCheck(
            name="meta_graph_api",
            label=label,
            status=HealthStatus.UNHEALTHY,
            latency_ms=latency,
            message=f"Meta Graph API returned {response.status_code}.",
        )
    if response.status_code >= 400:
        return ServiceCheck(
            name="meta_graph_api",
            label=label,
            status=HealthStatus.DEGRADED,
            latency_ms=latency,
            message=f"Meta Graph API returned {response.status_code} — check token or phone ID.",
        )
    return ServiceCheck(
        name="meta_graph_api",
        label=label,
        status=HealthStatus.HEALTHY,
        latency_ms=latency,
        message="Meta Graph API is reachable.",
    )


def check_llm_provider(settings: Settings, *, timeout: float) -> ServiceCheck:
    """Ping the configured LLM provider (Gemini) with a lightweight models GET."""
    label = settings.llm_provider_label
    api_key = settings.gemini_api_key.strip()
    if not api_key:
        return ServiceCheck(
            name="llm_provider",
            label=label,
            status=HealthStatus.DEGRADED,
            latency_ms=None,
            message="LLM API key is not configured for this instance.",
        )

    model = settings.gemini_model.strip()
    url = f"{_GEMINI_MODELS_BASE}/{model}"
    headers = {"x-goog-api-key": api_key}
    start = time.perf_counter()
    try:
        response = httpx.get(url, headers=headers, timeout=timeout)
        latency = _elapsed_ms(start)
    except httpx.TimeoutException:
        return ServiceCheck(
            name="llm_provider",
            label=label,
            status=HealthStatus.UNHEALTHY,
            latency_ms=_elapsed_ms(start),
            message=f"{label} request timed out.",
        )
    except httpx.HTTPError as exc:
        return ServiceCheck(
            name="llm_provider",
            label=label,
            status=HealthStatus.UNHEALTHY,
            latency_ms=_elapsed_ms(start),
            message=f"{label} network error: {exc}",
        )

    if response.status_code >= 500:
        return ServiceCheck(
            name="llm_provider",
            label=label,
            status=HealthStatus.UNHEALTHY,
            latency_ms=latency,
            message=f"{label} returned {response.status_code}.",
        )
    if response.status_code >= 400:
        return ServiceCheck(
            name="llm_provider",
            label=label,
            status=HealthStatus.DEGRADED,
            latency_ms=latency,
            message=f"{label} returned {response.status_code} — check API key or model name.",
        )
    return ServiceCheck(
        name="llm_provider",
        label=label,
        status=HealthStatus.HEALTHY,
        latency_ms=latency,
        message=f"{label} is reachable.",
    )


def check_firebase_latency(
    settings: Settings,
    *,
    threshold_ms: int,
) -> ServiceCheck:
    """FTLD 13.3.2 — measure Firestore read/write latency."""
    label = "Firebase / Firestore"
    if not settings.firebase_service_account_key_path.strip() and not settings.firebase_project_id.strip():
        # ADC may still work in deployed environments.
        pass

    db = get_firestore()
    doc_ref = db.collection(_HEALTH_COLLECTION).document(_PROBE_DOC)
    payload = {"checked_at": time.time(), "probe": True}
    start = time.perf_counter()
    try:
        doc_ref.set(payload)
        snapshot = doc_ref.get()
        latency = _elapsed_ms(start)
    except Exception as exc:  # noqa: BLE001 — surface any Firestore failure
        logger.warning("FIREBASE_HEALTH_CHECK_FAILED detail=%s", exc)
        return ServiceCheck(
            name="firebase",
            label=label,
            status=HealthStatus.UNHEALTHY,
            latency_ms=_elapsed_ms(start),
            message=f"Firestore read/write failed: {exc}",
        )

    if not snapshot.exists:
        return ServiceCheck(
            name="firebase",
            label=label,
            status=HealthStatus.UNHEALTHY,
            latency_ms=latency,
            message="Firestore probe document could not be read back.",
        )

    latency_warning = latency > threshold_ms
    if latency_warning:
        return ServiceCheck(
            name="firebase",
            label=label,
            status=HealthStatus.DEGRADED,
            latency_ms=latency,
            message=(
                f"Firestore latency {latency:.0f} ms exceeds "
                f"threshold of {threshold_ms} ms."
            ),
            latency_warning=True,
        )
    return ServiceCheck(
        name="firebase",
        label=label,
        status=HealthStatus.HEALTHY,
        latency_ms=latency,
        message="Firestore read/write is within latency threshold.",
    )


def _overall_ui_level(service_rows: list[dict]) -> str:
    if any(row["ui_level"] == "red" for row in service_rows):
        return "red"
    if any(row["ui_level"] == "yellow" for row in service_rows):
        return "yellow"
    return "green"


def run_system_health_checks(
    settings: Settings | None = None,
    *,
    latency_threshold_ms: int | None = None,
    record_history: bool = False,
    force_history: bool = False,
) -> dict:
    """Run all dependency probes and return a serializable payload."""
    cfg = settings or get_settings()
    timeout = cfg.health_check_timeout_seconds
    threshold = latency_threshold_ms if latency_threshold_ms is not None else cfg.latency_threshold_ms

    service_checks = [
        check_meta_graph_api(cfg, timeout=timeout),
        check_llm_provider(cfg, timeout=timeout),
        check_firebase_latency(cfg, threshold_ms=threshold),
    ]
    service_rows = [svc.as_dict() for svc in service_checks]

    overall = HealthStatus.HEALTHY
    for svc in service_checks:
        if svc.status == HealthStatus.UNHEALTHY:
            overall = HealthStatus.UNHEALTHY
            break
        if svc.status == HealthStatus.DEGRADED and overall == HealthStatus.HEALTHY:
            overall = HealthStatus.DEGRADED

    uptime_percent = round(
        sum(row["uptime_percent"] for row in service_rows) / len(service_rows),
        1,
    )

    payload = {
        "status": "ok",
        "environment": cfg.environment,
        "checked_at": time.time(),
        "overall_status": overall.value,
        "overall_ui_level": _overall_ui_level(service_rows),
        "uptime_percent": uptime_percent,
        "latency_threshold_ms": threshold,
        "services": service_rows,
    }

    if record_history:
        record_health_snapshot(payload, force=force_history)

    history = get_health_history()
    payload["history"] = history
    payload["uptime_24h_percent"] = compute_uptime_24h(
        history, fallback=uptime_percent
    )

    return payload
