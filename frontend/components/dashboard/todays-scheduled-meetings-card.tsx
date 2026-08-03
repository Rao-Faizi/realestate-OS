"use client";

import type { KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  GLASS_PANEL,
  EXECUTIVE_DASHBOARD_CARD,
} from "@/components/dashboard/dashboard-panel-styles";
import { useTodayScheduledMeetings } from "@/lib/hooks/use-today-scheduled-meetings";

const SMART_SCHEDULING_ROUTE = "/dashboard/calendar";

export function TodaysScheduledMeetingsCard() {
  const router = useRouter();
  const { displayValue, loading } = useTodayScheduledMeetings();

  function navigateToSchedule() {
    router.push(SMART_SCHEDULING_ROUTE);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      navigateToSchedule();
    }
  }

  return (
    <article
      role="link"
      tabIndex={0}
      aria-label="Today's scheduled meetings — open Smart Scheduling"
      onClick={navigateToSchedule}
      onKeyDown={handleKeyDown}
      className={`${GLASS_PANEL} ${EXECUTIVE_DASHBOARD_CARD} cursor-pointer select-none transition-all duration-200 hover:border-amber-500/40 hover:bg-amber-50/50 active:scale-[0.99] dark:hover:border-amber-500/30 dark:hover:bg-slate-950/60`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(245,158,11,0.08),transparent_58%)]"
      />

      <div className="relative z-[1] flex shrink-0 items-start justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-widest text-slate-500">
          Today&apos;s Scheduled Meetings
        </p>
        <span className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-500/20 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-amber-400">
          <span aria-hidden>●</span>
          Live
        </span>
      </div>

      <div className="relative z-[1] flex min-h-0 flex-1 flex-col items-center justify-center px-2 py-3">
        <p
          className={`text-center text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white ${
            loading ? "animate-pulse opacity-70" : ""
          }`}
          title={displayValue}
        >
          {loading ? "—" : displayValue}
        </p>
      </div>
    </article>
  );
}
