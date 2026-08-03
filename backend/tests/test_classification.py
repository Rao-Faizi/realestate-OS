"""Lead scoring tests — FTLD 3.3.4 (budget thresholds → VIP/Hot/Warm/Cold)."""

from core import config
from services.ai_engine.classification import classify_budget


def settings_with(vip=1_000_000, hot=500_000, warm=100_000):
    return config.Settings(
        _env_file=None,
        budget_threshold_vip=vip,
        budget_threshold_hot=hot,
        budget_threshold_warm=warm,
    )


def patch_settings(monkeypatch, settings):
    monkeypatch.setattr(
        "services.ai_engine.classification.get_settings", lambda: settings
    )


def test_vip_at_and_above_threshold(monkeypatch):
    patch_settings(monkeypatch, settings_with())
    assert classify_budget(1_000_000) == "VIP"
    assert classify_budget(5_000_000) == "VIP"


def test_hot_band(monkeypatch):
    patch_settings(monkeypatch, settings_with())
    assert classify_budget(500_000) == "Hot"
    assert classify_budget(999_999) == "Hot"


def test_warm_band(monkeypatch):
    patch_settings(monkeypatch, settings_with())
    assert classify_budget(100_000) == "Warm"
    assert classify_budget(499_999) == "Warm"


def test_cold_below_warm(monkeypatch):
    patch_settings(monkeypatch, settings_with())
    assert classify_budget(99_999) == "Cold"
    assert classify_budget(0) == "Cold"


def test_unknown_budget_unclassified(monkeypatch):
    patch_settings(monkeypatch, settings_with())
    assert classify_budget(None) is None


def test_thresholds_come_from_configuration(monkeypatch):
    patch_settings(monkeypatch, settings_with(vip=200, hot=100, warm=50))
    assert classify_budget(250) == "VIP"
    assert classify_budget(150) == "Hot"
    assert classify_budget(75) == "Warm"
    assert classify_budget(10) == "Cold"
