"""Timezone-aware slot computation for the autonomous scheduler
(FTLD Ticket 7).

Pure logic — no Firestore, no LLM — so double-booking and timezone
behavior are fully unit-testable. All persistence stays in UTC
(TAD: meetings.scheduled_at is UTC); conversion to the tenant's
local clock happens only at the edges (slot generation from local
working hours, and chat formatting per FTLD 7.3.3).
"""

from dataclasses import dataclass, field
from datetime import datetime, time, timedelta, timezone, tzinfo
from zoneinfo import ZoneInfo

WEEKDAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

# Customers must not be offered a slot starting sooner than this.
MIN_LEAD_TIME = timedelta(minutes=60)


@dataclass(frozen=True)
class SchedulingConfig:
    """Admin-defined working hours (FTLD 7.3.1), tenant-local."""

    working_days: tuple[str, ...] = ("Mon", "Tue", "Wed", "Thu", "Fri")
    start_hour: int = 9
    end_hour: int = 17
    slot_minutes: int = 60
    max_meetings_per_day: int = 8

    @classmethod
    def from_tenant(cls, tenant: dict) -> "SchedulingConfig":
        """Build from the tenant doc's `scheduling` map, with defaults."""
        raw = tenant.get("scheduling") or {}
        defaults = cls()
        return cls(
            working_days=tuple(raw.get("working_days") or defaults.working_days),
            start_hour=int(raw.get("start_hour", defaults.start_hour)),
            end_hour=int(raw.get("end_hour", defaults.end_hour)),
            slot_minutes=int(raw.get("slot_minutes", defaults.slot_minutes)),
            max_meetings_per_day=int(
                raw.get("max_meetings_per_day", defaults.max_meetings_per_day)
            ),
        )


@dataclass
class SlotQuery:
    config: SchedulingConfig
    tz_name: str
    now_utc: datetime
    booked_utc: list[datetime] = field(default_factory=list)
    days_ahead: int = 7
    limit: int = 3


def _safe_zone(tz_name: str) -> tzinfo:
    try:
        return ZoneInfo(tz_name)
    except Exception:
        return timezone.utc


def compute_available_slots(q: SlotQuery) -> list[datetime]:
    """Return up to `limit` free slot start times in UTC.

    Guarantees (FTLD 7.3.2):
      - slots fall on the tenant's working days/hours in THEIR timezone
      - no slot collides with an existing 'Booked' meeting
      - days already at max_meetings_per_day yield no further slots
      - nothing in the past (or inside the minimum lead time)
    """
    tz = _safe_zone(q.tz_name)
    now_local = q.now_utc.astimezone(tz)
    earliest = now_local + MIN_LEAD_TIME

    booked_local = [b.astimezone(tz) for b in q.booked_utc]
    booked_starts = {b.replace(second=0, microsecond=0) for b in booked_local}
    per_day_counts: dict[str, int] = {}
    for b in booked_local:
        key = b.date().isoformat()
        per_day_counts[key] = per_day_counts.get(key, 0) + 1

    slots: list[datetime] = []
    for day_offset in range(q.days_ahead + 1):
        day = (now_local + timedelta(days=day_offset)).date()
        if WEEKDAY_NAMES[day.weekday()] not in q.config.working_days:
            continue
        if per_day_counts.get(day.isoformat(), 0) >= q.config.max_meetings_per_day:
            continue

        remaining_today = q.config.max_meetings_per_day - per_day_counts.get(
            day.isoformat(), 0
        )
        taken = 0
        cursor = datetime.combine(day, time(q.config.start_hour, 0), tzinfo=tz)
        day_end = datetime.combine(day, time(0, 0), tzinfo=tz) + timedelta(
            hours=q.config.end_hour
        )
        step = timedelta(minutes=q.config.slot_minutes)

        while cursor + step <= day_end and taken < remaining_today:
            if cursor >= earliest and cursor not in booked_starts:
                slots.append(cursor.astimezone(timezone.utc))
                taken += 1
                if len(slots) >= q.limit:
                    return slots
            cursor += step

    return slots


def format_slot_local(slot_utc: datetime, tz_name: str) -> str:
    """Render a UTC slot in the tenant's local clock (FTLD 7.3.3)."""
    local = slot_utc.astimezone(_safe_zone(tz_name))
    return local.strftime("%A, %B %d at %I:%M %p").replace(" 0", " ")


def format_slot_menu(slots_utc: list[datetime], tz_name: str) -> str:
    """Numbered slot menu the AI relays over WhatsApp."""
    return "\n".join(
        f"{i}. {format_slot_local(slot, tz_name)}"
        for i, slot in enumerate(slots_utc, start=1)
    )
