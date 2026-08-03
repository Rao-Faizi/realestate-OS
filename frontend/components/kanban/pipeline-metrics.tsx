"use client";

import { formatBudget, useTenant } from "@/lib/tenant-context";
import type { PipelineMetrics } from "@/lib/lead-intelligence";

function MiniSparkline({ data }: { data: number[] }) {
  const w = 56;
  const h = 22;
  const max = Math.max(...data, 1);
  const points = data
    .map((v, i) => {
      const x = (i / Math.max(data.length - 1, 1)) * w;
      const y = h - (v / max) * (h - 2) - 1;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="shrink-0 text-[var(--accent)]"
      aria-hidden
    >
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
        opacity={0.85}
      />
    </svg>
  );
}

function CircularProgress({ value, size = 36 }: { value: number; size?: number }) {
  const r = (size - 4) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (value / 100) * c;

  return (
    <svg width={size} height={size} className="shrink-0 -rotate-90" aria-hidden>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--border)"
        strokeWidth="3"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--accent)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        className="transition-[stroke-dashoffset] duration-500"
      />
    </svg>
  );
}

function MetricCard({
  label,
  children,
  className = "",
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <article
      className={`min-w-[9.5rem] shrink-0 snap-start rounded-lg border border-[var(--border)] bg-[color-mix(in_srgb,var(--surface)_55%,transparent)] p-4 backdrop-blur-sm lg:min-w-0 ${className}`}
    >
      <p className="text-[10px] font-medium uppercase tracking-wide text-[var(--text-muted)]">
        {label}
      </p>
      <div className="mt-1.5">{children}</div>
    </article>
  );
}

export function PipelineMetricsRow({ metrics }: { metrics: PipelineMetrics }) {
  const tenant = useTenant();
  const pipelineLabel =
    formatBudget(metrics.totalPipelineValue, tenant?.currency) ??
    (metrics.totalPipelineValue > 0 ? metrics.totalPipelineValue.toLocaleString() : "—");

  const trend = metrics.pipelineTrendPercent;
  const trendUp = trend != null && trend >= 0;

  return (
    <section
      aria-label="Pipeline executive summary"
      className="mb-3 flex gap-3 overflow-x-auto pb-1 snap-x snap-mandatory scrollbar-thin lg:mb-2 lg:grid lg:grid-cols-4 lg:overflow-visible lg:pb-0"
    >
      <MetricCard label="Total pipeline value">
        <div className="flex items-end justify-between gap-2">
          <p className="text-lg font-semibold tabular-nums leading-tight text-[var(--text-primary)]">
            {pipelineLabel}
          </p>
          {trend != null && (
            <span
              className={`inline-flex items-center gap-0.5 text-[11px] font-medium tabular-nums ${
                trendUp ? "text-[var(--success-text)]" : "text-[var(--error-text)]"
              }`}
            >
              <span aria-hidden>{trendUp ? "↑" : "↓"}</span>
              {trendUp ? "+" : ""}
              {trend}%
            </span>
          )}
        </div>
      </MetricCard>

      <MetricCard label="Active leads">
        <div className="flex items-center justify-between gap-2">
          <p className="text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {metrics.activeLeads}
          </p>
          <MiniSparkline data={metrics.activitySparkline} />
        </div>
      </MetricCard>

      <MetricCard label="Avg. AI match score">
        <div className="flex items-center justify-between gap-2">
          <p className="text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {metrics.avgAiMatchScore}%
          </p>
          <CircularProgress value={metrics.avgAiMatchScore} />
        </div>
      </MetricCard>

      <MetricCard label="Deals won">
        <p className="text-lg font-semibold leading-tight text-[var(--text-primary)]">
          {metrics.dealsWonThisMonth}
          <span className="ml-1.5 text-xs font-normal text-[var(--text-muted)]">this month</span>
        </p>
      </MetricCard>
    </section>
  );
}
