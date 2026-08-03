/** Shared date/time helpers for the calendar views (tenant timezone aware). */

export const DAY_MS = 24 * 60 * 60 * 1000;

export const WEEKDAY_KEYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const DAY_PILL_LABELS = ["M", "T", "W", "T", "F", "S", "S"] as const;

export const SLOT_LENGTHS = [15, 30, 45, 60, 90, 120] as const;

export function startOfWeek(anchor: Date): Date {
  const d = new Date(anchor);
  d.setHours(0, 0, 0, 0);
  const dow = (d.getDay() + 6) % 7;
  return new Date(d.getTime() - dow * DAY_MS);
}

export function startOfMonth(anchor: Date): Date {
  const d = new Date(anchor);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return new Date(d);
}

export function endOfMonth(anchor: Date): Date {
  const d = startOfMonth(anchor);
  d.setMonth(d.getMonth() + 1);
  return d;
}

export function addMonths(date: Date, delta: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + delta);
  return d;
}

export function formatInTz(
  date: Date,
  tz: string | undefined,
  opts: Intl.DateTimeFormatOptions
): string {
  try {
    return new Intl.DateTimeFormat(undefined, { ...opts, timeZone: tz }).format(date);
  } catch {
    return new Intl.DateTimeFormat(undefined, opts).format(date);
  }
}

export interface TzDateParts {
  year: string;
  month: string;
  day: string;
  weekday: string;
  hour: number;
  minute: number;
  dayKey: string;
}

export function getPartsInTz(date: Date, tz: string | undefined): TzDateParts {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));

  const hourRaw = Number(map.hour ?? 0);
  return {
    year: map.year ?? "",
    month: map.month ?? "",
    day: map.day ?? "",
    weekday: map.weekday ?? "",
    hour: hourRaw === 24 ? 0 : hourRaw,
    minute: Number(map.minute ?? 0),
    dayKey: `${map.year}-${map.month}-${map.day}`,
  };
}

export function hourLabel(hour: number): string {
  if (hour === 0 || hour === 24) return "12 AM";
  if (hour === 12) return "12 PM";
  return hour < 12 ? `${hour} AM` : `${hour - 12} PM`;
}

export function calendarTitle(anchor: Date, tz: string | undefined, mode: "week" | "month"): string {
  if (mode === "month") {
    return formatInTz(anchor, tz, { month: "long", year: "numeric" });
  }
  const weekStart = startOfWeek(anchor);
  const weekEnd = new Date(weekStart.getTime() + 6 * DAY_MS);
  const startMonth = formatInTz(weekStart, tz, { month: "short" });
  const endMonth = formatInTz(weekEnd, tz, { month: "short" });
  const year = formatInTz(weekEnd, tz, { year: "numeric" });
  if (startMonth === endMonth) {
    return formatInTz(anchor, tz, { month: "long", year: "numeric" });
  }
  return `${startMonth} – ${endMonth} ${year}`;
}

export function monthGridDays(anchor: Date): Date[] {
  const first = startOfMonth(anchor);
  const start = startOfWeek(first);
  const cells: Date[] = [];
  for (let i = 0; i < 42; i++) {
    cells.push(new Date(start.getTime() + i * DAY_MS));
  }
  return cells;
}
