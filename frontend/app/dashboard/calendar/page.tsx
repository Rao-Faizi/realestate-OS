"use client";

import { SmartSchedulingTimeline } from "@/components/calendar/smart-scheduling-timeline";
import { AvailabilityPanel } from "@/components/calendar/availability-panel";
import { useAuth } from "@/lib/auth-context";

export default function CalendarPage() {
  const { claims } = useAuth();
  const isAdmin = claims?.role === "Admin";

  return (
    <div className="flex w-full flex-col gap-8 lg:flex-row lg:items-start">
      <section className="min-w-0 flex-1">
        <SmartSchedulingTimeline />
      </section>

      <aside className="w-full shrink-0 lg:w-[min(100%,22rem)]">
        <AvailabilityPanel isAdmin={isAdmin} />
      </aside>
    </div>
  );
}
