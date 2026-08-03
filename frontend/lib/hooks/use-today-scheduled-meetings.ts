"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { subscribeToMeetings, type Meeting } from "@/lib/meetings";

function getLocalDayWindow(date = new Date()): { start: Date; end: Date } {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
  const end = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1, 0, 0, 0, 0);
  return { start, end };
}

export function useTodayScheduledMeetings() {
  const { claims, user } = useAuth();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [dayKey, setDayKey] = useState(() => new Date().toDateString());

  useEffect(() => {
    const interval = window.setInterval(() => {
      const next = new Date().toDateString();
      setDayKey((prev) => (prev === next ? prev : next));
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!claims?.tenantId || !user) {
      setMeetings([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const { start, end } = getLocalDayWindow(new Date(dayKey));

    const unsubscribe = subscribeToMeetings(
      claims,
      user.uid,
      start,
      end,
      (next) => {
        setMeetings(next);
        setLoading(false);
      },
      () => {
        setMeetings([]);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [claims, user, dayKey]);

  const activeCount = useMemo(
    () => meetings.filter((meeting) => meeting.status === "Booked").length,
    [meetings]
  );

  const displayValue = useMemo(() => {
    if (activeCount > 0) return `${activeCount} Active`;
    return "0 Scheduled";
  }, [activeCount]);

  return { activeCount, displayValue, loading };
}
