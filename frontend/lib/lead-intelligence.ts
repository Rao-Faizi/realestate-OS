/**
 * Derived AI match score and pipeline metrics from lead documents.
 * Scores are computed client-side until a dedicated backend field exists.
 */

import type { Lead, PipelineStage } from "@/lib/leads";

export type AiScoreTier = "green" | "yellow" | "red";

const MS_DAY = 86_400_000;

function sumBudget(leads: Lead[]): number {
  return leads.reduce((acc, l) => acc + (l.budget ?? 0), 0);
}

function isActiveLead(lead: Lead): boolean {
  return lead.is_active !== false && lead.pipeline_status !== "Closed";
}

function startOfDay(epochMs: number): number {
  const d = new Date(epochMs);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function isInCurrentMonth(epochMs: number): boolean {
  const d = new Date(epochMs);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

/** 0–100 AI match score derived from classification, stage, and engagement signals. */
export function computeAiMatchScore(lead: Lead): number {
  let score = 48;

  switch (lead.classification) {
    case "VIP":
      score += 32;
      break;
    case "Hot":
      score += 24;
      break;
    case "Warm":
      score += 14;
      break;
    case "Cold":
      score -= 8;
      break;
    default:
      break;
  }

  const stageBoost: Record<PipelineStage, number> = {
    New: 0,
    Qualified: 10,
    "Meeting Scheduled": 16,
    Negotiation: 22,
    Closed: 8,
  };
  score += stageBoost[lead.pipeline_status] ?? 0;

  if (lead.intent) score += 4;
  if (lead.budget && lead.budget > 0) score += 6;
  if (lead.is_urgent) score += 6;
  if (lead.last_offer_verdict === "Serious") score += 10;
  if (lead.is_ai_paused) score -= 12;

  return Math.min(100, Math.max(0, Math.round(score)));
}

export function aiScoreTier(score: number): AiScoreTier {
  if (score >= 80) return "green";
  if (score >= 50) return "yellow";
  return "red";
}

export function aiScoreBadgeClass(tier: AiScoreTier): string {
  switch (tier) {
    case "green":
      return "bg-[var(--success-bg)] text-[var(--success-text)] ring-[var(--success-text)]/30";
    case "yellow":
      return "bg-[var(--warning-bg)] text-[var(--warning-text)] ring-[var(--warning-text)]/30";
    case "red":
      return "bg-[var(--error-bg)] text-[var(--error-text)] ring-[var(--error-text)]/30";
  }
}

export interface PipelineMetrics {
  totalPipelineValue: number;
  pipelineTrendPercent: number | null;
  activeLeads: number;
  activitySparkline: number[];
  avgAiMatchScore: number;
  dealsWonThisMonth: number;
}

export function computePipelineMetrics(leads: Lead[]): PipelineMetrics {
  const active = leads.filter(isActiveLead);
  const totalPipelineValue = sumBudget(active);

  const now = Date.now();
  const weekMs = 7 * MS_DAY;
  const recentActive = active.filter(
    (l) => (l.last_contact_at?.toMillis() ?? l.created_at?.toMillis() ?? 0) >= now - weekMs
  );
  const priorActive = active.filter((l) => {
    const t = l.last_contact_at?.toMillis() ?? l.created_at?.toMillis() ?? 0;
    return t >= now - 2 * weekMs && t < now - weekMs;
  });
  const recentSum = sumBudget(recentActive);
  const priorSum = sumBudget(priorActive);
  let pipelineTrendPercent: number | null = null;
  if (priorSum > 0) {
    pipelineTrendPercent = Math.round(((recentSum - priorSum) / priorSum) * 100);
  } else if (recentSum > 0) {
    pipelineTrendPercent = 100;
  } else {
    pipelineTrendPercent = 0;
  }

  const scores = active.map(computeAiMatchScore);
  const avgAiMatchScore =
    scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  const activitySparkline: number[] = [];
  for (let i = 6; i >= 0; i--) {
    const dayStart = startOfDay(now - i * MS_DAY);
    const dayEnd = dayStart + MS_DAY;
    const count = leads.filter((l) => {
      const t = l.last_contact_at?.toMillis() ?? l.created_at?.toMillis();
      return t != null && t >= dayStart && t < dayEnd;
    }).length;
    activitySparkline.push(count);
  }

  const dealsWonThisMonth = leads.filter((l) => {
    if (l.pipeline_status !== "Closed") return false;
    const t = l.last_contact_at?.toMillis() ?? l.created_at?.toMillis();
    return t != null && isInCurrentMonth(t);
  }).length;

  return {
    totalPipelineValue,
    pipelineTrendPercent,
    activeLeads: active.length,
    activitySparkline,
    avgAiMatchScore,
    dealsWonThisMonth,
  };
}

export function formatWhatsAppActivity(lead: Lead): string {
  const t = lead.last_contact_at?.toMillis();
  if (!t) return "WhatsApp · —";
  const diff = Date.now() - t;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "WhatsApp · Just now";
  if (mins < 60) return `WhatsApp · ${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `WhatsApp · ${hours}h ago`;
  return `WhatsApp · ${Math.floor(hours / 24)}d ago`;
}
