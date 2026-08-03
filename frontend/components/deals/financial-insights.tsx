"use client";

import { TrendingUp, Wallet, Users } from "lucide-react";
import {
  formatPkrExecutive,
  type LedgerFinancialInsights,
} from "@/lib/deals";

interface FinancialInsightsProps {
  insights: LedgerFinancialInsights;
}

const CARDS = [
  {
    key: "totalSalesVolume" as const,
    label: "Total Sales Volume",
    sublabel: "Approved transactions",
    icon: TrendingUp,
    accent: "from-emerald-500/20 to-emerald-500/5 border-emerald-500/25 text-emerald-400",
  },
  {
    key: "netAgencyRevenue" as const,
    label: "Net Agency Revenue",
    sublabel: "Agency share of commissions",
    icon: Wallet,
    accent: "from-purple-500/20 to-purple-500/5 border-purple-500/25 text-purple-400",
  },
  {
    key: "pendingAgentPayouts" as const,
    label: "Pending Agent Payouts",
    sublabel: "Approved · Unpaid",
    icon: Users,
    accent: "from-amber-500/20 to-amber-500/5 border-amber-500/25 text-amber-400",
  },
];

export function FinancialInsights({ insights }: FinancialInsightsProps) {
  const values = {
    totalSalesVolume: formatPkrExecutive(insights.totalSalesVolume),
    netAgencyRevenue: formatPkrExecutive(insights.netAgencyRevenue),
    pendingAgentPayouts: formatPkrExecutive(insights.pendingAgentPayouts),
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {CARDS.map((card) => {
        const Icon = card.icon;
        return (
          <article
            key={card.key}
            className={`rounded-2xl border bg-gradient-to-br p-5 shadow-[0_0_24px_rgba(0,0,0,0.18)] backdrop-blur-md ${card.accent}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  {card.label}
                </p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-[1.65rem] dark:text-white">
                  {values[card.key]}
                </p>
                <p className="mt-1 text-xs text-slate-500">{card.sublabel}</p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 dark:border-white/10 dark:bg-slate-950/40">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
            </div>
            {card.key === "totalSalesVolume" && (
              <p className="mt-4 text-[11px] text-slate-500">
                {insights.approvedDealCount} approved deal
                {insights.approvedDealCount === 1 ? "" : "s"} in ledger
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}
