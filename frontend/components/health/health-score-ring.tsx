"use client";

import type { UiLevel } from "@/lib/system-health";

const LEVEL_STROKE: Record<UiLevel, string> = {
  green: "var(--success-text)",
  yellow: "var(--warning-text)",
  red: "var(--error-text)",
};

export function HealthScoreRing({
  score,
  level,
  label = "Health score",
}: {
  score: number;
  level: UiLevel;
  label?: string;
}) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, score));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
      <svg
        className="-rotate-90"
        width="144"
        height="144"
        viewBox="0 0 144 144"
        role="img"
        aria-label={`${label}: ${clamped}%`}
      >
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke="var(--border)"
          strokeWidth="10"
        />
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke={LEVEL_STROKE[level]}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-3xl font-semibold tabular-nums text-[var(--text-high)]">
          {clamped}
        </span>
        <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-medium)]">
          {label}
        </span>
      </div>
    </div>
  );
}
