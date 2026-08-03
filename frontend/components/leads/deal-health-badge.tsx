"use client";

export type DealHealthTier = "high" | "mid" | "low";

export function dealHealthTier(score: number): DealHealthTier {
  if (score >= 80) return "high";
  if (score >= 50) return "mid";
  return "low";
}

export function dealHealthRingStyles(tier: DealHealthTier): {
  ring: string;
  text: string;
  glow: string;
  pulse: boolean;
} {
  switch (tier) {
    case "high":
      return {
        ring: "stroke-emerald-400",
        text: "text-emerald-400",
        glow: "shadow-[0_0_14px_rgba(52,211,153,0.45)] border-emerald-500/30",
        pulse: false,
      };
    case "mid":
      return {
        ring: "stroke-amber-400",
        text: "text-amber-400",
        glow: "shadow-[0_0_14px_rgba(251,191,36,0.35)] border-amber-500/30",
        pulse: false,
      };
    case "low":
      return {
        ring: "stroke-red-400",
        text: "text-red-400",
        glow: "shadow-[0_0_12px_rgba(248,113,113,0.3)] border-red-500/25",
        pulse: true,
      };
  }
}

interface DealHealthBadgeProps {
  score: number;
  insight: string;
  compact?: boolean;
}

export function DealHealthBadge({ score, insight, compact = false }: DealHealthBadgeProps) {
  const tier = dealHealthTier(score);
  const styles = dealHealthRingStyles(tier);
  const radius = compact ? 14 : 16;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const size = compact ? "h-9 w-9" : "h-10 w-10";

  return (
    <div className="group/deal relative inline-flex">
      <div
        className={`relative flex ${size} shrink-0 items-center justify-center rounded-full border bg-slate-950/80 ${styles.glow} ${
          styles.pulse ? "animate-pulse" : ""
        }`}
        aria-label={`Deal health ${score} percent`}
      >
        <svg
          className={`absolute inset-0 h-full w-full -rotate-90 ${compact ? "p-0.5" : "p-1"}`}
          viewBox="0 0 36 36"
          aria-hidden
        >
          <circle
            cx="18"
            cy="18"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            className="text-slate-800"
          />
          <circle
            cx="18"
            cy="18"
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className={styles.ring}
          />
        </svg>
        <span className={`relative text-[10px] font-bold tabular-nums ${styles.text}`}>
          {score}
        </span>
      </div>

      {!compact && (
        <span className="ml-2 hidden self-center text-[10px] font-medium text-slate-500 sm:inline">
          Deal Health
        </span>
      )}

      <div
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-56 -translate-x-1/2 rounded-xl border border-white/10 bg-slate-900/95 px-3 py-2.5 text-left opacity-0 shadow-xl backdrop-blur-md transition-opacity duration-200 group-hover/deal:opacity-100"
      >
        <p className="text-[10px] font-semibold uppercase tracking-wider text-purple-400/90">
          AI Insight
        </p>
        <p className="mt-1 text-xs leading-relaxed text-slate-300">{insight}</p>
      </div>
    </div>
  );
}
