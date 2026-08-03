import type { PipelineStage } from "@/lib/leads";

export interface StageTheme {
  dot: string;
  columnBg: string;
  headerBorder: string;
}

export const STAGE_THEME: Record<PipelineStage, StageTheme> = {
  New: {
    dot: "bg-[var(--info-text)]",
    columnBg: "bg-[var(--info-bg)]/20",
    headerBorder: "border-[var(--info-text)]/30",
  },
  Qualified: {
    dot: "bg-[var(--color-primary)]",
    columnBg: "bg-[var(--color-primary)]/5",
    headerBorder: "border-[var(--color-primary)]/30",
  },
  "Meeting Scheduled": {
    dot: "bg-[var(--color-accent)]",
    columnBg: "bg-[var(--color-accent)]/10",
    headerBorder: "border-[var(--color-accent)]/30",
  },
  Negotiation: {
    dot: "bg-[var(--warning-text)]",
    columnBg: "bg-[var(--warning-bg)]/20",
    headerBorder: "border-[var(--warning-text)]/30",
  },
  Closed: {
    dot: "bg-[var(--success-text)]",
    columnBg: "bg-[var(--success-bg)]/20",
    headerBorder: "border-[var(--success-text)]/30",
  },
};

/** Shorter column titles so five stages fit without horizontal scroll (lg+). */
export const STAGE_SHORT_LABELS: Record<PipelineStage, string> = {
  New: "New",
  Qualified: "Qualified",
  "Meeting Scheduled": "Meeting",
  Negotiation: "Negotiation",
  Closed: "Closed",
};
