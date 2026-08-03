"""System health probe tests — FTLD Ticket 13."""

from unittest.mock import MagicMock

import httpx
import pytest

from core.config import Settings, get_settings
from services.health.checks import (
    HealthStatus,
    check_firebase_latency,
    check_llm_provider,
    check_meta_graph_api,
    run_system_health_checks,
)


@pytest.fixture(autouse=True)
def clear_settings_cache():
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _settings(**overrides) -> Settings:
    base = {
        "meta_graph_api_token": "meta-token",
        "whatsapp_phone_number_id": "123456789",
        "meta_graph_api_base_url": "https://graph.facebook.com",
        "meta_api_version": "v21.0",
        "gemini_api_key": "gemini-key",
        "gemini_model": "gemini-2.5-flash",
        "llm_provider_label": "Google Gemini",
        "latency_threshold_ms": 500,
        "health_check_timeout_seconds": 5.0,
        "firebase_service_account_key_path": "./serviceAccountKey.json",
        "firebase_project_id": "test-project",
    }
    base.update(overrides)
    return Settings(**base)


def test_meta_red_on_5xx(monkeypatch):
    def fake_get(*args, **kwargs):
        request = httpx.Request("GET", "https://graph.facebook.com/test")
        return httpx.Response(503, request=request)

    monkeypatch.setattr("services.health.checks.httpx.get", fake_get)
    result = check_meta_graph_api(_settings(), timeout=5.0)
    assert result.status == HealthStatus.UNHEALTHY
    assert "503" in result.message


def test_meta_red_on_timeout(monkeypatch):
    def fake_get(*args, **kwargs):
        raise httpx.TimeoutException("timed out")

    monkeypatch.setattr("services.health.checks.httpx.get", fake_get)
    result = check_meta_graph_api(_settings(), timeout=5.0)
    assert result.status == HealthStatus.UNHEALTHY
    assert "timed out" in result.message.lower()


def test_meta_healthy_on_200(monkeypatch):
    def fake_get(*args, **kwargs):
        request = httpx.Request("GET", "https://graph.facebook.com/test")
        return httpx.Response(200, json={"id": "123456789"}, request=request)

    monkeypatch.setattr("services.health.checks.httpx.get", fake_get)
    result = check_meta_graph_api(_settings(), timeout=5.0)
    assert result.status == HealthStatus.HEALTHY


def test_llm_red_on_5xx(monkeypatch):
    def fake_get(*args, **kwargs):
        request = httpx.Request("GET", "https://generativelanguage.googleapis.com/test")
        return httpx.Response(500, request=request)

    monkeypatch.setattr("services.health.checks.httpx.get", fake_get)
    result = check_llm_provider(_settings(), timeout=5.0)
    assert result.status == HealthStatus.UNHEALTHY


def test_firebase_latency_warning(monkeypatch):
    doc_ref = MagicMock()
    doc_ref.set.return_value = None
    doc_ref.get.return_value = MagicMock(exists=True)

    collection = MagicMock()
    collection.document.return_value = doc_ref
    db = MagicMock()
    db.collection.return_value = collection
    monkeypatch.setattr("services.health.checks.get_firestore", lambda: db)

    times = iter([0.0, 0.75])
    monkeypatch.setattr("services.health.checks.time.perf_counter", lambda: next(times))

    result = check_firebase_latency(_settings(), threshold_ms=500)
    assert result.status == HealthStatus.DEGRADED
    assert result.latency_warning is True
    assert "750" in result.message or "exceeds" in result.message


def test_run_system_health_overall_unhealthy(monkeypatch):
    monkeypatch.setattr(
        "services.health.checks.check_meta_graph_api",
        lambda *args, **kwargs: type(
            "R",
            (),
            {
                    "as_dict": lambda self: {
                        "name": "meta_graph_api",
                        "label": "Meta",
                        "status": "unhealthy",
                        "ui_level": "red",
                        "latency_ms": 100.0,
                        "uptime_percent": 0.0,
                        "message": "down",
                        "latency_warning": False,
                    },
                "status": HealthStatus.UNHEALTHY,
            },
        )(),
    )
    monkeypatch.setattr(
        "services.health.checks.check_llm_provider",
        lambda *args, **kwargs: type(
            "R",
            (),
            {
                    "as_dict": lambda self: {
                        "name": "llm_provider",
                        "label": "LLM",
                        "status": "healthy",
                        "ui_level": "green",
                        "latency_ms": 50.0,
                        "uptime_percent": 100.0,
                        "message": "ok",
                        "latency_warning": False,
                    },
                "status": HealthStatus.HEALTHY,
            },
        )(),
    )
    monkeypatch.setattr(
        "services.health.checks.check_firebase_latency",
        lambda *args, **kwargs: type(
            "R",
            (),
            {
                    "as_dict": lambda self: {
                        "name": "firebase",
                        "label": "Firebase",
                        "status": "healthy",
                        "ui_level": "green",
                        "latency_ms": 40.0,
                        "uptime_percent": 100.0,
                        "message": "ok",
                        "latency_warning": False,
                    },
                "status": HealthStatus.HEALTHY,
            },
        )(),
    )

    payload = run_system_health_checks(_settings())
    assert payload["overall_status"] == "unhealthy"
    assert len(payload["services"]) == 3
