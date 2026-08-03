"use client";

import type { HealthHistoryPoint } from "@/lib/system-health";

const BAR_COLOR: Record<string, string> = {
  green: "bg-[var(--success-text)]",
  yellow: "bg-[var(--warning-text)]",
  red: "bg-[var(--error-text)]",
};

export function UptimeHistoryChart({
  history,
  uptime24h,
}: {
  history: HealthHistoryPoint[];
  uptime24h: number;
}) {
  if (history.length === 0) {
    return (
      <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-high)]">24-hour uptime</h2>
            <p className="mt-1 text-xs text-[var(--text-medium)]">
              History builds as probes run. Check back after a few minutes.
            </p>
          </div>
          <p className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-high)]">
            {uptime24h}
            <span className="text-sm text-[var(--text-medium)]">%</span>
          </p>
        </div>
        <div className="mt-4 flex h-16 items-end gap-0.5 rounded-lg bg-[var(--background)] p-2">
          {Array.from({ length: 24 }).map((_, i) => (
            <div
              key={i}
              className="flex-1 rounded-sm bg-[var(--border)] opacity-40"
              style={{ height: "30%" }}
            />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-high)]">24-hour uptime</h2>
          <p className="mt-1 text-xs text-[var(--text-medium)]">
            Each bar is a snapshot — green is fully healthy, yellow degraded, red down.
          </p>
        </div>
        <div className="text-right">
          <p className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-high)]">
            {uptime24h}
            <span className="text-sm text-[var(--text-medium)]">%</span>
          </p>
          <p className="text-[10px] uppercase tracking-wider text-[var(--text-disabled)]">
            {history.length} snapshots
          </p>
        </div>
      </div>

      <div
        className="mt-4 flex h-20 items-end gap-0.5 overflow-hidden rounded-lg bg-[var(--background)] p-2"
        role="img"
        aria-label={`Uptime history: ${uptime24h}% over 24 hours`}
      >
        {history.map((point, index) => {
          const level = point.overall_ui_level ?? "green";
          const height = Math.max(20, Math.min(100, point.uptime_percent ?? 100));
          return (
            <div
              key={`${point.checked_at}-${index}`}
              className={`min-w-[3px] flex-1 rounded-sm transition-all ${BAR_COLOR[level] ?? BAR_COLOR.green}`}
              style={{ height: `${height}%`, opacity: level === "green" ? 0.85 : 1 }}
              title={`${new Date(point.checked_at * 1000).toLocaleString()} — ${level}`}
            />
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-4 text-[10px] font-medium uppercase tracking-wider text-[var(--text-disabled)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-[var(--success-text)]" /> Healthy
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-[var(--warning-text)]" /> Degraded
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-[var(--error-text)]" /> Down
        </span>
      </div>
    </section>
  );
}
