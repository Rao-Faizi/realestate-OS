"use client";

import { calendarTitle } from "@/lib/calendar-utils";

function IconChevronLeft() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M15 18l-6-6 6-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconChevronRight() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M9 18l6-6-6-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface CalendarHeaderProps {
  anchor: Date;
  timezone?: string;
  viewMode: "week" | "month";
  onViewModeChange: (mode: "week" | "month") => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
}

export function CalendarHeader({
  anchor,
  timezone,
  viewMode,
  onViewModeChange,
  onPrev,
  onNext,
  onToday,
}: CalendarHeaderProps) {
  const title = calendarTitle(anchor, timezone, viewMode);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-lg border border-slate-800 bg-slate-900/40">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous"
            className="flex h-9 w-9 items-center justify-center text-slate-300 transition hover:bg-slate-800/60 hover:text-white"
          >
            <IconChevronLeft />
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Next"
            className="flex h-9 w-9 items-center justify-center border-l border-slate-800 text-slate-300 transition hover:bg-slate-800/60 hover:text-white"
          >
            <IconChevronRight />
          </button>
        </div>

        <button
          type="button"
          onClick={onToday}
          className="h-9 rounded-lg border border-slate-800 bg-slate-900/40 px-3 text-sm font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800/60"
        >
          Today
        </button>

        <h2 className="text-lg font-semibold tracking-tight text-slate-100 sm:text-xl">{title}</h2>
      </div>

      <div
        className="flex rounded-lg border border-slate-800 bg-slate-900/40 p-0.5"
        role="group"
        aria-label="Calendar view"
      >
        {(["week", "month"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => onViewModeChange(mode)}
            aria-pressed={viewMode === mode}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold capitalize transition ${
              viewMode === mode
                ? "bg-[var(--color-primary)] text-white shadow-sm"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {mode}
          </button>
        ))}
      </div>
    </div>
  );
}
