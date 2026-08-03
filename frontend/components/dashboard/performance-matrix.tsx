"use client";

import { useEffect, useId, useMemo, useState } from "react";
import {
  buildPerformanceMetrics,
  computeCrmPulse,
  PERFORMANCE_MATRIX_TITLE,
  type PerformanceRingMetric,
} from "@/lib/agent-performance-demo";
import {
  EMPTY_LEDGER_INSIGHTS,
  type LedgerFinancialInsights,
} from "@/lib/deals";
import {
  EMPTY_PIPELINE_SUMMARY,
  type PipelineSummary,
} from "@/lib/hooks/use-executive-pipeline-pulse";
import {
  GLASS_PANEL,
  GLASS_PANEL_GLOW,
  EXECUTIVE_DASHBOARD_CARD,
  METRIC_SUB_LABEL,
  METRIC_SUB_VALUE,
  INNER_TILE,
  SECTION_LABEL,
} from "@/components/dashboard/dashboard-panel-styles";

const GAUGE_VIEW_WIDTH = 200;
const GAUGE_VIEW_HEIGHT = 110;
const GAUGE_CENTER_X = 100;
const GAUGE_CENTER_Y = 100;
const GAUGE_RADIUS = 80;
const GAUGE_ARC_PATH = `M ${GAUGE_CENTER_X - GAUGE_RADIUS} ${GAUGE_CENTER_Y} A ${GAUGE_RADIUS} ${GAUGE_RADIUS} 0 0 1 ${GAUGE_CENTER_X + GAUGE_RADIUS} ${GAUGE_CENTER_Y}`;

const COLOR_STYLES = {
  emerald: { text: "text-emerald-400" },
  purple: { text: "text-purple-400" },
  indigo: { text: "text-indigo-400" },
} as const;

function needleRotationForScore(score: number): number {
  const clamped = Math.min(Math.max(score, 0), 100);
  return (clamped / 100) * 180 - 90;
}

function scoreLabel(centerLabel: "TARGET HIT" | "CRM PULSE"): string {
  return centerLabel === "TARGET HIT" ? "CRM SCORE" : "PULSE";
}

function CrmSpeedometerGauge({
  score,
  centerLabel,
  loading,
  animated,
}: {
  score: number;
  centerLabel: "TARGET HIT" | "CRM PULSE";
  loading: boolean;
  animated: boolean;
}) {
  const gradientId = useId().replace(/:/g, "");
  const needleRotation = needleRotationForScore(animated && !loading ? score : 0);
  const displayValue = loading ? "0%" : `${score}%`;
  const label = loading ? "Syncing" : scoreLabel(centerLabel);

  return (
    <div className="relative flex w-[7.5rem] shrink-0 flex-col items-center sm:w-[8rem]">
      <svg
        viewBox={`0 0 ${GAUGE_VIEW_WIDTH} ${GAUGE_VIEW_HEIGHT}`}
        width="100%"
        height="auto"
        className={`block max-h-[5.25rem] overflow-visible sm:max-h-[5.75rem] ${loading ? "animate-pulse" : ""}`}
        role="img"
        aria-label={`CRM speedometer at ${loading ? "syncing" : `${score} percent`}`}
      >
        <defs>
          <linearGradient
            id={gradientId}
            gradientUnits="userSpaceOnUse"
            x1={GAUGE_CENTER_X - GAUGE_RADIUS}
            y1={GAUGE_CENTER_Y}
            x2={GAUGE_CENTER_X + GAUGE_RADIUS}
            y2={GAUGE_CENTER_Y}
          >
            <stop offset="0%" stopColor="#ef4444" />
            <stop offset="30%" stopColor="#f59e0b" />
            <stop offset="65%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#10b981" />
          </linearGradient>
          <filter id={`${gradientId}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="#22d3ee" floodOpacity="0.85" />
          </filter>
          <filter id={`${gradientId}-needle-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow dx="0" dy="0" stdDeviation="1.5" floodColor="#ffffff" floodOpacity="0.55" />
          </filter>
        </defs>

        <path
          d={GAUGE_ARC_PATH}
          fill="none"
          stroke="currentColor"
          strokeWidth={14}
          strokeLinecap="round"
          className="text-slate-800/90"
        />

        <path
          d={GAUGE_ARC_PATH}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={14}
          strokeLinecap="round"
          className={loading ? "opacity-60" : "opacity-100"}
        />

        <g
          style={{
            transform: `rotate(${needleRotation}deg)`,
            transformOrigin: `${GAUGE_CENTER_X}px ${GAUGE_CENTER_Y}px`,
            transition: loading
              ? "none"
              : "transform 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)",
            willChange: "transform",
          }}
        >
          <polygon
            points={`${GAUGE_CENTER_X - 2},${GAUGE_CENTER_Y} ${GAUGE_CENTER_X},${GAUGE_CENTER_Y - 58} ${GAUGE_CENTER_X + 2},${GAUGE_CENTER_Y}`}
            fill="#f8fafc"
            filter={`url(#${gradientId}-needle-glow)`}
          />
        </g>

        <circle
          cx={GAUGE_CENTER_X}
          cy={GAUGE_CENTER_Y}
          r={4.5}
          fill="#22d3ee"
          stroke="#f8fafc"
          strokeWidth={1.5}
          filter={`url(#${gradientId}-glow)`}
        />
        <circle cx={GAUGE_CENTER_X} cy={GAUGE_CENTER_Y} r={2} fill="#ffffff" />
      </svg>

      <div className="relative z-[1] -mt-2 flex w-full flex-col items-center pt-0.5 text-center">
        <p
          className={`text-[9px] font-bold uppercase tracking-widest text-slate-500 ${
            loading ? "animate-pulse" : ""
          }`}
        >
          {label}
        </p>
        <p
          className={`mt-0.5 bg-gradient-to-b from-slate-900 via-slate-700 to-slate-500 bg-clip-text text-base font-black tracking-tight text-transparent sm:text-lg dark:from-white dark:via-slate-100 dark:to-slate-300 ${
            loading ? "animate-pulse opacity-70" : ""
          }`}
          title={displayValue}
        >
          {displayValue}
        </p>
      </div>
    </div>
  );
}

function MetricLegend({ metric }: { metric: PerformanceRingMetric }) {
  const styles = COLOR_STYLES[metric.color];

  return (
    <div className={`group flex min-h-0 min-w-0 flex-1 flex-col justify-center ${INNER_TILE} px-2.5 py-2 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:hover:border-slate-700/70 dark:hover:bg-slate-950/50`}>
      <p className={`${METRIC_SUB_LABEL} !text-[9px]`}>{metric.label}</p>
      <div className="mt-0.5 flex items-baseline justify-between gap-1">
        <p className={`${METRIC_SUB_VALUE} !text-sm`} title={metric.primaryValue}>
          {metric.primaryValue}
        </p>
        <span className={`shrink-0 text-[10px] font-bold tabular-nums ${styles.text}`}>
          {metric.percent}%
        </span>
      </div>
    </div>
  );
}

export function PerformanceMatrix({
  insights = EMPTY_LEDGER_INSIGHTS,
  pipeline = EMPTY_PIPELINE_SUMMARY,
  revenueTarget,
  loading = false,
}: {
  insights?: LedgerFinancialInsights;
  pipeline?: PipelineSummary;
  revenueTarget?: number | null;
  loading?: boolean;
}) {
  const [animated, setAnimated] = useState(false);

  const crmPulse = useMemo(
    () => computeCrmPulse(insights, pipeline, revenueTarget),
    [insights, pipeline, revenueTarget]
  );

  const metrics = useMemo(
    () => buildPerformanceMetrics(insights, crmPulse),
    [insights, crmPulse]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => setAnimated(true), 80);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (loading) {
      setAnimated(false);
      return;
    }
    setAnimated(false);
    const timer = window.setTimeout(() => setAnimated(true), 80);
    return () => window.clearTimeout(timer);
  }, [
    loading,
    crmPulse.percent,
    insights.netAgencyRevenue,
    insights.totalPayoutsFormed,
    insights.approvedDealCount,
    pipeline.totalLeads,
    pipeline.closedLeads,
  ]);

  return (
    <section className={`${GLASS_PANEL} ${EXECUTIVE_DASHBOARD_CARD}`}>
      <div aria-hidden className={GLASS_PANEL_GLOW} />

      <div className="relative z-[1] flex shrink-0 items-center justify-between gap-2">
        <h2 className={SECTION_LABEL}>{PERFORMANCE_MATRIX_TITLE}</h2>
        <span
          className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-widest ${
            loading
              ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
          }`}
        >
          {loading ? "Syncing" : "Live"}
        </span>
      </div>

      <div className="relative z-[1] mt-3 flex min-h-0 min-w-0 flex-1 items-center gap-3 sm:gap-4">
        <CrmSpeedometerGauge
          score={crmPulse.percent}
          centerLabel={crmPulse.centerLabel}
          loading={loading}
          animated={animated}
        />

        <div className="flex min-h-0 min-w-0 flex-1 flex-col justify-evenly gap-1.5">
          {metrics.map((metric) => (
            <MetricLegend key={metric.id} metric={metric} />
          ))}
        </div>
      </div>
    </section>
  );
}
