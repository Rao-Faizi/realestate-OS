/** Performance ring metrics — revenue & payouts bind to live Firestore ledger data. */

import { formatPkrExecutive, type LedgerFinancialInsights } from "@/lib/deals";

export interface PerformanceRingMetric {
  id: string;
  label: string;
  percent: number;
  primaryValue: string;
  secondaryValue: string;
  detail: string;
  color: "emerald" | "purple" | "indigo";
  ringRadius: number;
}

export interface PipelineSummary {
  totalLeads: number;
  closedLeads: number;
}

export interface CrmPulseMetric {
  percent: number;
  centerLabel: "TARGET HIT" | "CRM PULSE";
  detail: string;
}

const RESPONSE_SPEED_METRIC: PerformanceRingMetric = {
  id: "response",
  label: "WhatsApp Auto-Response Speed",
  percent: 90,
  primaryValue: "Avg 4 mins",
  secondaryValue: "Sub-5 min SLA",
  detail: "AI daemon maintaining elite response velocity.",
  color: "indigo",
  ringRadius: 44,
};

/** Derive an inferred net-revenue target from gross sales volume when tenant target is unset. */
function inferRevenueTarget(totalSalesVolume: number): number {
  if (totalSalesVolume <= 0) return 0;
  return totalSalesVolume * 0.05;
}

export function computeCrmPulse(
  insights: LedgerFinancialInsights,
  pipeline: PipelineSummary,
  revenueTarget?: number | null
): CrmPulseMetric {
  const explicitTarget =
    revenueTarget != null && Number.isFinite(revenueTarget) && revenueTarget > 0
      ? revenueTarget
      : null;

  if (explicitTarget !== null) {
    const percent = Math.min(
      100,
      Math.round((insights.netAgencyRevenue / explicitTarget) * 100)
    );
    return {
      percent,
      centerLabel: "TARGET HIT",
      detail: `Net agency profit vs configured PKR target.`,
    };
  }

  if (insights.totalSalesVolume > 0) {
    const inferredTarget = inferRevenueTarget(insights.totalSalesVolume);
    const percent = Math.min(
      100,
      Math.round((insights.netAgencyRevenue / inferredTarget) * 100)
    );
    return {
      percent,
      centerLabel: "TARGET HIT",
      detail: `Revenue achievement vs inferred sales-volume target.`,
    };
  }

  const { totalLeads, closedLeads } = pipeline;
  const percent =
    totalLeads > 0 ? Math.min(100, Math.round((closedLeads / totalLeads) * 100)) : 0;

  return {
    percent,
    centerLabel: "CRM PULSE",
    detail: `Lead-to-deal conversion across ${totalLeads} pipeline opportunit${totalLeads === 1 ? "y" : "ies"}.`,
  };
}

export function buildPerformanceMetrics(
  insights: LedgerFinancialInsights,
  crmPulse: CrmPulseMetric
): PerformanceRingMetric[] {
  const { netAgencyRevenue, totalSalesVolume, totalPayoutsFormed, approvedDealCount } =
    insights;

  const payoutsPercent =
    totalPayoutsFormed > 0
      ? Math.min(
          100,
          Math.max(
            12,
            Math.round((totalPayoutsFormed / Math.max(totalSalesVolume, 1)) * 100 * 3)
          )
        )
      : 0;

  return [
    {
      id: "revenue",
      label: "Net Agency Profit",
      percent: crmPulse.percent,
      primaryValue: formatPkrExecutive(netAgencyRevenue),
      secondaryValue: formatPkrExecutive(totalSalesVolume),
      detail: crmPulse.detail,
      color: "emerald",
      ringRadius: 92,
    },
    {
      id: "payouts",
      label: "Total Payouts Formed",
      percent: totalPayoutsFormed > 0 ? Math.max(payoutsPercent, 10) : 0,
      primaryValue: formatPkrExecutive(totalPayoutsFormed),
      secondaryValue: `${approvedDealCount} Approved`,
      detail: "Sum of agent payout across approved transactions.",
      color: "purple",
      ringRadius: 68,
    },
    RESPONSE_SPEED_METRIC,
  ];
}

export const PERFORMANCE_MATRIX_TITLE = "Performance Matrix";
