"""Slot computation tests — FTLD 7.3.1 / 7.3.2 / 7.3.3."""

from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from services.scheduler.slots import (
    SchedulingConfig,
    SlotQuery,
    compute_available_slots,
    format_slot_local,
    format_slot_menu,
)

CHICAGO = "America/Chicago"

# A Monday. 15:00 UTC == 10:00 in Chicago (CDT, UTC-5).
MONDAY_10AM_LOCAL = datetime(2026, 7, 6, 15, 0, tzinfo=timezone.utc)


def make_query(**overrides) -> SlotQuery:
    defaults = dict(
        config=SchedulingConfig(),
        tz_name=CHICAGO,
        now_utc=MONDAY_10AM_LOCAL,
        booked_utc=[],
        days_ahead=7,
        limit=3,
    )
    defaults.update(overrides)
    return SlotQuery(**defaults)


def local(slot_utc: datetime) -> datetime:
    return slot_utc.astimezone(ZoneInfo(CHICAGO))


# --- 7.3.1: working hours respected -------------------------------------


def test_slots_fall_within_working_hours():
    slots = compute_available_slots(make_query(limit=10))
    for slot in slots:
        loc = local(slot)
        assert 9 <= loc.hour < 17
        assert loc.strftime("%a") in ("Mon", "Tue", "Wed", "Thu", "Fri")


def test_non_working_days_excluded():
    config = SchedulingConfig(working_days=("Sat",))
    slots = compute_available_slots(make_query(config=config, limit=5))
    assert slots
    for slot in slots:
        assert local(slot).strftime("%a") == "Sat"


def test_max_meetings_per_day_caps_offers():
    config = SchedulingConfig(max_meetings_per_day=1)
    slots = compute_available_slots(make_query(config=config, limit=3))
    days = {local(s).date() for s in slots}
    assert len(days) == 3  # one slot per day, spread across days


def test_day_already_full_yields_no_slots_that_day():
    # Monday already has its single allowed meeting booked.
    config = SchedulingConfig(max_meetings_per_day=1)
    booked = [datetime(2026, 7, 6, 19, 0, tzinfo=timezone.utc)]  # Mon 2pm local
    slots = compute_available_slots(
        make_query(config=config, booked_utc=booked, limit=3)
    )
    assert all(local(s).date().isoformat() != "2026-07-06" for s in slots)


# --- 7.3.2: no double booking, nothing in the past ----------------------


def test_booked_slots_never_reoffered():
    booked = [datetime(2026, 7, 6, 18, 0, tzinfo=timezone.utc)]  # Mon 1pm local
    slots = compute_available_slots(make_query(booked_utc=booked, limit=10))
    assert booked[0] not in slots


def test_past_and_too_soon_slots_excluded():
    # now is Monday 10:00 local; with a 60-minute lead time the 9:00,
    # 10:00 (and 11:00 boundary-exact) slots must not be offered.
    slots = compute_available_slots(make_query(limit=1))
    first = local(slots[0])
    assert first >= datetime(2026, 7, 6, 11, 0, tzinfo=ZoneInfo(CHICAGO))


def test_returns_at_most_limit():
    assert len(compute_available_slots(make_query(limit=3))) == 3


def test_no_working_days_returns_empty():
    config = SchedulingConfig(working_days=())
    assert compute_available_slots(make_query(config=config)) == []


# --- 7.3.3: UTC -> tenant timezone conversion ---------------------------


def test_format_slot_renders_tenant_local_time():
    # 19:00 UTC on 2026-07-06 is 2:00 PM in Chicago (CDT).
    slot = datetime(2026, 7, 6, 19, 0, tzinfo=timezone.utc)
    label = format_slot_local(slot, CHICAGO)
    assert "2:00 PM" in label
    assert "Monday" in label


def test_format_slot_menu_numbers_sequentially():
    slots = [
        datetime(2026, 7, 6, 19, 0, tzinfo=timezone.utc),
        datetime(2026, 7, 7, 14, 0, tzinfo=timezone.utc),
    ]
    menu = format_slot_menu(slots, CHICAGO)
    lines = menu.splitlines()
    assert lines[0].startswith("1. ")
    assert lines[1].startswith("2. ")


def test_invalid_timezone_falls_back_to_utc():
    slot = datetime(2026, 7, 6, 19, 0, tzinfo=timezone.utc)
    label = format_slot_local(slot, "Not/AZone")
    assert "7:00 PM" in label
