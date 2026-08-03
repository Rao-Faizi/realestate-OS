"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  formatInTz,
  getPartsInTz,
  monthGridDays,
  startOfMonth,
  WEEKDAY_KEYS,
} from "@/lib/calendar-utils";
import type { Meeting } from "@/lib/meetings";

function dayKey(date: Date, timezone?: string): string {
  const p = getPartsInTz(date, timezone);
  return `${p.year}-${p.month}-${p.day}`;
}

interface CalendarMonthGridProps {
  anchor: Date;
  meetings: Meeting[];
  timezone?: string;
  isAdmin: boolean;
  onCancel: (meeting: Meeting) => void;
}

export function CalendarMonthGrid({
  anchor,
  meetings,
  timezone,
  isAdmin,
  onCancel,
}: CalendarMonthGridProps) {
  const cells = useMemo(() => monthGridDays(anchor), [anchor]);
  const monthStart = startOfMonth(anchor);
  const currentMonth = monthStart.getMonth();
  const todayKey = dayKey(new Date(), timezone);

  const byDay = useMemo(() => {
    const map = new Map<string, Meeting[]>();
    for (const meeting of meetings) {
      if (meeting.status === "Cancelled") continue;
      const key = dayKey(meeting.scheduled_at.toDate(), timezone);
      map.set(key, [...(map.get(key) ?? []), meeting]);
    }
    return map;
  }, [meetings, timezone]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/40">
      <div className="grid grid-cols-7 border-b border-slate-800 bg-slate-900/30">
        {WEEKDAY_KEYS.map((label) => (
          <div
            key={label}
            className="border-r border-slate-800 px-2 py-2 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-500 last:border-r-0"
          >
            {label}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7">
        {cells.map((day) => {
          const key = dayKey(day, timezone);
          const inMonth = day.getMonth() === currentMonth;
          const isToday = key === todayKey;
          const dayMeetings = byDay.get(key) ?? [];

          return (
            <div
              key={day.toISOString()}
              className={`min-h-[5.5rem] border-b border-r border-slate-800/80 p-1.5 last:border-r-0 sm:min-h-[6.5rem] ${
                inMonth ? "bg-slate-900/15" : "bg-slate-950/60"
              } ${isToday ? "ring-1 ring-inset ring-indigo-500/40" : ""}`}
            >
              <p
                className={`mb-1 text-right text-xs font-semibold tabular-nums ${
                  inMonth ? (isToday ? "text-indigo-300" : "text-slate-300") : "text-slate-600"
                }`}
              >
                {formatInTz(day, timezone, { day: "numeric" })}
              </p>
              <div className="flex flex-col gap-0.5">
                {dayMeetings.slice(0, 3).map((meeting) => (
                  <div
                    key={meeting.meeting_id}
                    className="group flex items-center gap-1 rounded bg-indigo-600/90 px-1 py-0.5 shadow-[0_0_8px_rgba(79,70,229,0.2)]"
                  >
                    <span className="truncate text-[9px] font-bold text-white">
                      {meeting.lead_name || "Client"}
                    </span>
                    <span className="shrink-0 rounded bg-white/15 px-0.5 text-[7px] font-bold text-indigo-100">
                      AI
                    </span>
                  </div>
                ))}
                {dayMeetings.length > 3 && (
                  <p className="text-[9px] text-slate-500">+{dayMeetings.length - 3} more</p>
                )}
              </div>
              {dayMeetings.length > 0 && isAdmin && (
                <div className="mt-1 hidden flex-col gap-0.5 sm:flex">
                  {dayMeetings.slice(0, 2).map((m) =>
                    m.status === "Booked" ? (
                      <button
                        key={`cancel-${m.meeting_id}`}
                        type="button"
                        onClick={() => onCancel(m)}
                        className="text-left text-[8px] text-slate-500 hover:text-slate-300"
                      >
                        Cancel {m.lead_name?.split(" ")[0] ?? "meeting"}
                      </button>
                    ) : null
                  )}
                </div>
              )}
              {dayMeetings.length === 1 && (
                <Link
                  href={`/dashboard/leads/${dayMeetings[0].lead_id}`}
                  className="mt-0.5 hidden text-[8px] text-indigo-400/80 hover:text-indigo-300 sm:inline"
                >
                  Open lead
                </Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
