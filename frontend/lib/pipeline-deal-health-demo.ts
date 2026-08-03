/**
 * Deal health scores and AI insights for pipeline (Kanban) leads.
 * Uses deterministic mock data keyed by lead_id until backend fields exist.
 */

import type { Lead } from "@/lib/leads";

export interface DealHealthData {
  dealHealthScore: number;
  dealHealthInsight: string;
}

/** Curated mock overrides for immediate premium visualization in demos. */
export const PIPELINE_DEAL_HEALTH_MOCK: Record<string, DealHealthData> = {
  "demo-lead-hot-1": {
    dealHealthScore: 88,
    dealHealthInsight:
      "High intent detected based on recent active chat, but financing options need confirmation.",
  },
  "demo-lead-warm-1": {
    dealHealthScore: 67,
    dealHealthInsight:
      "Steady engagement on WhatsApp; buyer comparing two listings — follow up with side-by-side tour slots.",
  },
  "demo-lead-cold-1": {
    dealHealthScore: 38,
    dealHealthInsight:
      "Low response velocity over 72h; recommend nurture drip before pushing on-site visit.",
  },
};

const HIGH_INSIGHTS = [
  "High intent detected based on recent active chat, but financing options need confirmation.",
  "Budget verified and tour-ready — strong close probability within 14 days.",
  "VIP signals across WhatsApp; owner match score exceeds 90% for current listing.",
];

const MID_INSIGHTS = [
  "Steady engagement on WhatsApp; buyer comparing two listings — follow up with side-by-side tour slots.",
  "Warm lead with partial budget disclosure — send installment breakdown to unlock next stage.",
  "Meeting scheduled but no offer yet; AI recommends property recap before the showing.",
];

const LOW_INSIGHTS = [
  "Low response velocity over 72h; recommend nurture drip before pushing on-site visit.",
  "Financing uncertainty flagged in chat — escalate to mortgage partner before tour.",
  "Cold classification with stale contact; re-engage via TikTok listing they saved.",
];

function hashLeadId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h << 5) - h + id.charCodeAt(i);
  return Math.abs(h);
}

function pickInsight(score: number, seed: number): string {
  const pool = score >= 80 ? HIGH_INSIGHTS : score >= 50 ? MID_INSIGHTS : LOW_INSIGHTS;
  return pool[seed % pool.length];
}

/** Derive deal health from lead signals when no mock override exists. */
export function computePipelineDealHealth(lead: Lead): DealHealthData {
  const override = PIPELINE_DEAL_HEALTH_MOCK[lead.lead_id];
  if (override) return override;

  let score = 42;

  switch (lead.classification) {
    case "VIP":
      score += 28;
      break;
    case "Hot":
      score += 22;
      break;
    case "Warm":
      score += 12;
      break;
    case "Cold":
      score -= 10;
      break;
    default:
      break;
  }

  const stageBoost: Record<string, number> = {
    New: 4,
    Qualified: 12,
    "Meeting Scheduled": 18,
    Negotiation: 24,
    Closed: 10,
  };
  score += stageBoost[lead.pipeline_status] ?? 0;

  if (lead.budget && lead.budget > 0) score += 8;
  if (lead.last_offer_verdict === "Serious") score += 12;
  if (lead.is_urgent) score += 6;
  if (lead.is_ai_paused) score -= 15;

  const lastContact = lead.last_contact_at?.toMillis() ?? lead.created_at?.toMillis();
  if (lastContact) {
    const daysSince = (Date.now() - lastContact) / 86_400_000;
    if (daysSince <= 1) score += 10;
    else if (daysSince <= 3) score += 4;
    else if (daysSince > 7) score -= 12;
  }

  const dealHealthScore = Math.min(100, Math.max(0, Math.round(score)));
  const dealHealthInsight = pickInsight(dealHealthScore, hashLeadId(lead.lead_id));

  return { dealHealthScore, dealHealthInsight };
}
