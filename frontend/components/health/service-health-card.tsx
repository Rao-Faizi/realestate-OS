"use client";

import { UI_LEVEL_STYLES, type ServiceHealthRow, type UiLevel } from "@/lib/system-health";
import { ServiceIconBadge } from "@/components/health/service-health-icons";

function latencyBarWidth(ms: number | null): string {
  if (ms == null) return "0%";
  const capped = Math.min(ms, 800);
  return `${Math.max(4, (capped / 800) * 100)}%`;
}

function latencyBarColor(level: UiLevel): string {
  if (level === "green") return "bg-[var(--success-text)]";
  if (level === "yellow") return "bg-[var(--warning-text)]";
  return "bg-[var(--error-text)]";
}

function StatusPill({ level }: { level: UiLevel }) {
  const style = UI_LEVEL_STYLES[level];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${style.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} aria-hidden />
      {style.label}
    </span>
  );
}

export function ServiceHealthCard({ service }: { service: ServiceHealthRow }) {
  return (
    <article className="group relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm transition hover:border-[var(--text-disabled)]">
      <div
        className={`absolute inset-x-0 top-0 h-0.5 ${
          service.ui_level === "green"
            ? "bg-[var(--success-text)]"
            : service.ui_level === "yellow"
              ? "bg-[var(--warning-text)]"
              : "bg-[var(--error-text)]"
        }`}
        aria-hidden
      />
      <div className="flex items-start gap-3">
        <ServiceIconBadge serviceName={service.name} uiLevel={service.ui_level} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-medium text-[var(--text-high)]">{service.label}</h3>
            <StatusPill level={service.ui_level} />
          </div>
          <p className="mt-1 line-clamp-2 text-sm text-[var(--text-medium)]">{service.message}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-disabled)]">
            Latency
          </p>
          <p className="mt-0.5 font-mono text-lg tabular-nums text-[var(--text-high)]">
            {service.latency_ms != null ? `${service.latency_ms}` : "—"}
            <span className="ml-0.5 text-xs text-[var(--text-medium)]">ms</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-disabled)]">
            Uptime
          </p>
          <p className="mt-0.5 font-mono text-lg tabular-nums text-[var(--text-high)]">
            {service.uptime_percent}
            <span className="ml-0.5 text-xs text-[var(--text-medium)]">%</span>
          </p>
        </div>
      </div>

      <div className="mt-3">
        <div className="mb-1 flex justify-between text-[10px] text-[var(--text-disabled)]">
          <span>Response</span>
          <span>{service.latency_ms != null ? `${service.latency_ms} ms` : "N/A"}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--background)]">
          <div
            className={`h-full rounded-full transition-all duration-500 ${latencyBarColor(service.ui_level)}`}
            style={{ width: latencyBarWidth(service.latency_ms) }}
            role="presentation"
          />
        </div>
      </div>
    </article>
  );
}

export function ServiceHealthCardSkeleton() {
  return (
    <div className="animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex gap-3">
        <div className="h-11 w-11 rounded-lg bg-[var(--background)]" />
        <div className="flex-1 space-y-2">
          <div className="h-4 w-32 rounded bg-[var(--background)]" />
          <div className="h-3 w-full rounded bg-[var(--background)]" />
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border)] pt-3">
        <div className="h-8 rounded bg-[var(--background)]" />
        <div className="h-8 rounded bg-[var(--background)]" />
      </div>
    </div>
  );
}
