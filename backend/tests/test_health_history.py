"""Tests for health snapshot history helpers."""

import time

from services.health.history import compute_uptime_24h, _compact_entry


def test_compact_entry_defaults():
    row = _compact_entry({})
    assert row["overall_ui_level"] == "green"
    assert row["uptime_percent"] == 100.0


def test_compute_uptime_24h_all_green():
    now = time.time()
    history = [
        {"checked_at": now - 3600, "overall_ui_level": "green"},
        {"checked_at": now - 1800, "overall_ui_level": "green"},
    ]
    assert compute_uptime_24h(history, fallback=50.0) == 100.0


def test_compute_uptime_24h_mixed():
    now = time.time()
    history = [
        {"checked_at": now - 3600, "overall_ui_level": "green"},
        {"checked_at": now - 1800, "overall_ui_level": "red"},
        {"checked_at": now - 900, "overall_ui_level": "yellow"},
        {"checked_at": now - 300, "overall_ui_level": "green"},
    ]
    assert compute_uptime_24h(history, fallback=0.0) == 50.0


def test_compute_uptime_24h_empty_uses_fallback():
    assert compute_uptime_24h([], fallback=87.5) == 87.5
