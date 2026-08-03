/** Mock metrics for the Executive Analytics Hub bento tiles. */

export type AiActionCategory = "whatsapp" | "smart-match" | "follow-up" | "system";

export interface RecentAiAction {
  time: string;
  text: string;
  category: AiActionCategory;
}

export const AI_LEAD_CONVERSION = {
  rate: 24.5,
  trendPercent: 3.2,
  sparkline: [12, 14, 13, 16, 18, 17, 21, 22, 24, 24.5],
};

export const TOP_PERFORMING_REGIONS = [
  { name: "DHA Phase 8", share: 60 },
  { name: "Clifton", share: 25 },
  { name: "Emaar", share: 15 },
] as const;

export const RECENT_AI_ACTIONS: RecentAiAction[] = [
  {
    time: "09:16 AM",
    text: "WhatsApp ice-breaker dispatched to Oliver Grant",
    category: "whatsapp",
  },
  {
    time: "09:15 AM",
    text: "Ghost-lead sweep completed — 3 contacts revived",
    category: "system",
  },
  {
    time: "09:12 AM",
    text: "Smart Match paired Amira Hassan → Obsidian Penthouse",
    category: "smart-match",
  },
  {
    time: "09:08 AM",
    text: "Auto-follow-up sent to Daniel Okonkwo (6d inactive)",
    category: "follow-up",
  },
];

export const AI_ACTION_DOT_STYLES: Record<
  AiActionCategory,
  { dot: string; line: string; glow: string }
> = {
  whatsapp: {
    dot: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]",
    line: "from-emerald-500/50",
    glow: "bg-emerald-50/80 dark:bg-emerald-500/10",
  },
  "smart-match": {
    dot: "bg-purple-400 shadow-[0_0_8px_rgba(192,132,252,0.75)]",
    line: "from-purple-500/50",
    glow: "bg-purple-50/80 dark:bg-purple-500/10",
  },
  "follow-up": {
    dot: "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]",
    line: "from-amber-500/50",
    glow: "bg-amber-50/80 dark:bg-amber-500/10",
  },
  system: {
    dot: "bg-slate-400 shadow-[0_0_6px_rgba(148,163,184,0.5)]",
    line: "from-slate-500/40",
    glow: "bg-slate-100/90 dark:bg-slate-500/10",
  },
};
