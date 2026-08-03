"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Plus,
  Sparkles,
  Video,
} from "lucide-react";
import { ScheduleMeetingModal } from "@/components/calendar/schedule-meeting-modal";
import { useAuth } from "@/lib/auth-context";
import { subscribeToMeetings, type Meeting } from "@/lib/meetings";
import { DEFAULT_SCHEDULING, useTenant } from "@/lib/tenant-context";
import { GLASS_PANEL, PAGE_WATERMARK } from "@/lib/tokens/ui-tokens";
import {
  addDays,
  DEMO_TIMELINE_EVENTS,
  formatScheduleDate,
  isSameDay,
  leadInitials,
  type MeetingLinkType,
  type TimelineEvent,
} from "@/lib/scheduling-timeline-demo";

function dayWindow(date: Date): { start: Date; end: Date } {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0);
  return { start, end };
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function meetingToTimelineEvent(
  meeting: Meeting,
  defaultDurationMinutes: number
): TimelineEvent {
  const start = meeting.scheduled_at.toDate();
  const duration = meeting.duration_minutes ?? defaultDurationMinutes;
  const end = new Date(start.getTime() + duration * 60_000);
  const leadName = meeting.lead_name?.trim() || "Client";
  const isOnline = meeting.type === "Online";
  const linkType: MeetingLinkType = isOnline ? "google-meet" : null;

  return {
    id: meeting.meeting_id,
    startTime: formatClock(start),
    endTime: formatClock(end),
    title:
      meeting.title?.trim() ||
      (isOnline ? `Virtual meeting with ${leadName}` : `Property tour with ${leadName}`),
    leadName,
    leadEmail: meeting.lead_email?.trim() || "",
    aiMatchScore: null,
    aiAutoScheduled: meeting.source !== "manual",
    linkType,
    linkLabel: isOnline ? "Join Google Meet" : "",
  };
}

function TimelineDot({ aiAutoScheduled }: { aiAutoScheduled: boolean }) {
  if (aiAutoScheduled) {
    return (
      <span
        className="absolute -left-[calc(0.4375rem+1px)] top-7 z-10 h-3.5 w-3.5 rounded-full border-2 border-purple-400/60 bg-purple-500 shadow-[0_0_12px_rgba(168,85,247,0.75)] animate-pulse"
        aria-hidden
      />
    );
  }

  return (
    <span
      className="absolute -left-[calc(0.4375rem+1px)] top-7 z-10 h-3.5 w-3.5 rounded-full border-2 border-slate-300 bg-slate-400 dark:border-slate-600 dark:bg-slate-700"
      aria-hidden
    />
  );
}

function MeetingLinkBadge({ linkType, label }: { linkType: MeetingLinkType; label: string }) {
  if (!linkType || !label) return null;

  if (linkType === "whatsapp") {
    return (
      <button
        type="button"
        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-600 transition hover:border-emerald-500/35 hover:bg-emerald-500/15 dark:text-emerald-400"
      >
        <MessageCircle className="h-3.5 w-3.5" aria-hidden />
        {label}
      </button>
    );
  }

  return (
    <button
      type="button"
      className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/20 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-600 transition hover:border-blue-500/35 hover:bg-blue-500/15 dark:text-blue-400"
    >
      <Video className="h-3.5 w-3.5" aria-hidden />
      {label}
    </button>
  );
}

function TimelineEventCard({ event }: { event: TimelineEvent }) {
  const initials = leadInitials(event.leadName);

  return (
    <article
      className={`relative ml-6 ${GLASS_PANEL} p-5 transition-all hover:border-purple-500/30 hover:shadow-md dark:hover:shadow-[0_8px_24px_rgba(139,92,246,0.08)]`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400">
          {event.startTime} – {event.endTime}
        </p>
        {event.aiAutoScheduled && (
          <span className="inline-flex w-fit items-center gap-1 rounded-full border border-purple-500/20 bg-purple-500/10 px-2 py-1 text-xs font-medium text-purple-600 dark:text-purple-400">
            <Sparkles className="h-3 w-3" aria-hidden />
            AI Auto-Scheduled
          </span>
        )}
      </div>

      <h3 className="mt-3 text-base font-semibold leading-snug text-slate-900 sm:text-lg dark:text-white">
        {event.title}
      </h3>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-slate-600 dark:text-slate-300">
              {event.leadName}
            </p>
            {event.leadEmail ? (
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">{event.leadEmail}</p>
            ) : null}
          </div>
        </div>

        {event.aiMatchScore !== null && (
          <span
            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold tabular-nums ${
              event.aiMatchScore >= 90
                ? "border-purple-500/25 bg-purple-500/10 text-purple-700 shadow-sm dark:text-purple-300 dark:shadow-[0_0_10px_rgba(139,92,246,0.15)]"
                : "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400"
            }`}
          >
            {event.aiMatchScore}% Match
          </span>
        )}
      </div>

      {event.linkType && (
        <div className="mt-4">
          <MeetingLinkBadge linkType={event.linkType} label={event.linkLabel} />
        </div>
      )}
    </article>
  );
}

export function SmartSchedulingTimeline() {
  const { claims, user } = useAuth();
  const tenant = useTenant();
  const defaultDuration = tenant?.scheduling?.slot_minutes ?? DEFAULT_SCHEDULING.slot_minutes;

  const today = useMemo(() => new Date(), []);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [liveMeetings, setLiveMeetings] = useState<Meeting[]>([]);
  const [loadingMeetings, setLoadingMeetings] = useState(true);

  const dateLabel = formatScheduleDate(selectedDate);
  const isToday = isSameDay(selectedDate, today);

  useEffect(() => {
    if (!claims || !user) {
      setLiveMeetings([]);
      setLoadingMeetings(false);
      return;
    }

    setLoadingMeetings(true);
    const { start, end } = dayWindow(selectedDate);
    return subscribeToMeetings(
      claims,
      user.uid,
      start,
      end,
      (next) => {
        setLiveMeetings(next.filter((m) => m.status !== "Cancelled"));
        setLoadingMeetings(false);
      },
      () => {
        setLiveMeetings([]);
        setLoadingMeetings(false);
      }
    );
  }, [claims, user, selectedDate]);

  const events = useMemo(() => {
    if (liveMeetings.length > 0) {
      return liveMeetings.map((meeting) =>
        meetingToTimelineEvent(meeting, defaultDuration)
      );
    }
    // Keep demo cards only while loading or when the live day is empty —
    // once the user schedules, live data takes over for that day.
    if (loadingMeetings) return [];
    if (isToday) return DEMO_TIMELINE_EVENTS;
    return [];
  }, [liveMeetings, loadingMeetings, isToday, defaultDuration]);

  const showingDemo = liveMeetings.length === 0 && isToday && !loadingMeetings;

  return (
    <div className="relative w-full">
      <p
        aria-hidden
        className={`left-0 top-1 text-5xl sm:text-6xl lg:text-7xl ${PAGE_WATERMARK}`}
      >
        Smart Scheduling
      </p>

      <header className="relative z-[1] mb-8 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Smart Scheduling
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-600 sm:text-base dark:text-slate-500">
            AI-managed property tours and client meetings.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900/50">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => addDays(d, -1))}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex min-w-[10rem] items-center justify-center gap-2 px-2 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
              <CalendarDays className="h-4 w-4 shrink-0 text-purple-600 dark:text-purple-400" aria-hidden />
              <span className="truncate">{dateLabel}</span>
            </div>

            <button
              type="button"
              onClick={() => setSelectedDate((d) => addDays(d, 1))}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setSelectedDate(new Date())}
            disabled={isToday}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-default disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            Today
          </button>

          <button
            type="button"
            onClick={() => setScheduleOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2.5 text-sm font-medium text-white shadow-[0_0_20px_rgba(139,92,246,0.25)] transition hover:bg-purple-500 hover:shadow-[0_0_28px_rgba(139,92,246,0.35)]"
          >
            <Plus className="h-4 w-4" aria-hidden />
            Schedule Meeting
          </button>
        </div>
      </header>

      {showingDemo && (
        <p className="relative z-[1] mb-4 ml-4 text-xs text-slate-500 md:ml-8 dark:text-slate-500">
          Showing sample schedule — book a meeting to replace this with live bookings.
        </p>
      )}

      <div className="relative z-[1] ml-4 border-l-2 border-slate-200 shadow-none dark:border-slate-800/80 dark:shadow-[0_0_12px_rgba(139,92,246,0.06)] md:ml-8">
        {loadingMeetings ? (
          <p className="ml-6 text-sm text-slate-500 dark:text-slate-400">Loading meetings…</p>
        ) : events.length === 0 ? (
          <div className="ml-6 rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-4 py-8 text-center dark:border-slate-800 dark:bg-slate-900/40">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No meetings scheduled for this day.
            </p>
            <button
              type="button"
              onClick={() => setScheduleOpen(true)}
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-purple-700 transition hover:text-purple-600 dark:text-purple-300 dark:hover:text-purple-200"
            >
              <Plus className="h-4 w-4" aria-hidden />
              Schedule one now
            </button>
          </div>
        ) : (
          <ul className="space-y-6">
            {events.map((event) => (
              <li key={event.id} className="relative">
                <TimelineDot aiAutoScheduled={event.aiAutoScheduled} />
                <TimelineEventCard event={event} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <ScheduleMeetingModal
        open={scheduleOpen}
        initialDate={selectedDate}
        onClose={() => setScheduleOpen(false)}
        onScheduled={() => {
          /* Live subscription refreshes the timeline automatically. */
        }}
      />
    </div>
  );
}
