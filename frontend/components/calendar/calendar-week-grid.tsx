"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  DAY_MS,
  formatInTz,
  getPartsInTz,
  hourLabel,
  startOfWeek,
} from "@/lib/calendar-utils";
import type { Meeting } from "@/lib/meetings";
import type { SchedulingConfig } from "@/lib/tenant-context";
import { DEFAULT_SCHEDULING } from "@/lib/tenant-context";

const ROW_HEIGHT_PX = 48;

function dayKey(date: Date, timezone?: string): string {
  const p = getPartsInTz(date, timezone);
  return `${p.year}-${p.month}-${p.day}`;
}

interface CalendarWeekGridProps {
  anchor: Date;
  meetings: Meeting[];
  timezone?: string;
  scheduling?: SchedulingConfig;
  isAdmin: boolean;
  onCancel: (meeting: Meeting) => void;
}

export function CalendarWeekGrid({
  anchor,
  meetings,
  timezone,
  scheduling = DEFAULT_SCHEDULING,
  isAdmin,
  onCancel,
}: CalendarWeekGridProps) {
  const weekStart = useMemo(() => startOfWeek(anchor), [anchor]);
  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => new Date(weekStart.getTime() + i * DAY_MS)),
    [weekStart]
  );

  const gridStart = Math.max(0, scheduling.start_hour);
  const gridEnd = Math.min(24, scheduling.end_hour);
  const hours = useMemo(
    () => Array.from({ length: Math.max(gridEnd - gridStart, 1) }, (_, i) => gridStart + i),
    [gridStart, gridEnd]
  );

  const todayKey = dayKey(new Date(), timezone);
  const dayKeys = useMemo(() => days.map((d) => dayKey(d, timezone)), [days, timezone]);

  const meetingsByColumn = useMemo(() => {
    const columns: Meeting[][] = Array.from({ length: 7 }, () => []);
    for (const meeting of meetings) {
      if (meeting.status === "Cancelled") continue;
      const key = dayKey(meeting.scheduled_at.toDate(), timezone);
      const idx = dayKeys.indexOf(key);
      if (idx >= 0) columns[idx].push(meeting);
    }
    return columns;
  }, [meetings, dayKeys, timezone]);

  const slotMinutes = scheduling.slot_minutes || 60;

  function meetingStyle(meeting: Meeting): { top: number; height: number } {
    const parts = getPartsInTz(meeting.scheduled_at.toDate(), timezone);
    const totalMinutesFromStart = (parts.hour - gridStart) * 60 + parts.minute;
    const top = Math.max(0, (totalMinutesFromStart / 60) * ROW_HEIGHT_PX);
    const height = Math.max((slotMinutes / 60) * ROW_HEIGHT_PX - 2, 28);
    return { top, height };
  }

  const gridHeight = hours.length * ROW_HEIGHT_PX;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/40">
      <div className="grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))] border-b border-slate-800 bg-slate-900/30">
        <div className="border-r border-slate-800" />
        {days.map((day) => {
          const key = dayKey(day, timezone);
          const isToday = key === todayKey;

          return (
            <div
              key={day.toISOString()}
              className={`border-r border-slate-800 px-2 py-2.5 text-center last:border-r-0 ${
                isToday ? "bg-indigo-500/10" : ""
              }`}
            >
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                {formatInTz(day, timezone, { weekday: "short" })}
              </p>
              <p
                className={`mt-0.5 text-sm font-semibold tabular-nums ${
                  isToday ? "text-indigo-300" : "text-slate-200"
                }`}
              >
                {formatInTz(day, timezone, { day: "numeric" })}
              </p>
            </div>
          );
        })}
      </div>

      <div className="max-h-[min(68vh,720px)] overflow-y-auto">
        <div
          className="relative grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))]"
          style={{ minHeight: gridHeight }}
        >
          {hours.map((hour, rowIdx) => (
            <div key={hour} className="contents">
              <div
                className="sticky left-0 z-10 border-r border-slate-800 bg-slate-950/95 pr-2 text-right text-[10px] font-medium text-slate-500"
                style={{ height: ROW_HEIGHT_PX, lineHeight: `${ROW_HEIGHT_PX}px` }}
              >
                {hourLabel(hour)}
              </div>
              {days.map((_, colIdx) => (
                <div
                  key={`${hour}-${colIdx}`}
                  className={`border-r border-t border-slate-800/80 last:border-r-0 ${
                    rowIdx % 2 === 0 ? "bg-slate-900/20" : "bg-transparent"
                  }`}
                  style={{ height: ROW_HEIGHT_PX }}
                />
              ))}
            </div>
          ))}

          <div className="pointer-events-none absolute inset-0 grid grid-cols-[3.25rem_repeat(7,minmax(0,1fr))]">
            <div />
            {days.map((_, colIdx) => (
              <div key={colIdx} className="relative">
                {meetingsByColumn[colIdx]?.map((meeting) => {
                  const { top, height } = meetingStyle(meeting);
                  const isCompleted = meeting.status === "Completed";
                  return (
                    <div
                      key={meeting.meeting_id}
                      style={{ top, height }}
                      className={`pointer-events-auto absolute inset-x-1 z-20 overflow-hidden rounded-md px-1.5 py-1 shadow-[0_0_14px_rgba(79,70,229,0.28)] ${
                        isCompleted
                          ? "border border-emerald-500/40 bg-emerald-700/80"
                          : "border border-indigo-400/30 bg-indigo-600/90"
                      }`}
                    >
                      <p className="truncate text-[11px] font-bold leading-tight text-white">
                        {meeting.lead_name || "Client"}
                      </p>
                      <div className="mt-0.5 flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-0.5 rounded bg-white/15 px-1 py-px text-[8px] font-semibold uppercase tracking-wide text-indigo-100">
                          <span aria-hidden>✦</span> AI
                        </span>
                        <span className="truncate text-[9px] text-indigo-100/90">
                          {formatInTz(meeting.scheduled_at.toDate(), timezone, {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <div className="mt-1 flex gap-1">
                        <Link
                          href={`/dashboard/leads/${meeting.lead_id}`}
                          className="text-[9px] font-medium text-white/90 underline underline-offset-2 hover:text-white"
                        >
                          View
                        </Link>
                        {isAdmin && meeting.status === "Booked" && (
                          <button
                            type="button"
                            onClick={() => onCancel(meeting)}
                            className="text-[9px] font-medium text-white/70 hover:text-white"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
