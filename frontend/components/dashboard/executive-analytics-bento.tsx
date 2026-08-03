"use client";

import type { ReactNode } from "react";
import { ArrowUpRight, TrendingUp } from "lucide-react";
import {
  AI_ACTION_DOT_STYLES,
  RECENT_AI_ACTIONS,
  type RecentAiAction,
} from "@/lib/executive-analytics-demo";
import {
  EMPTY_LEDGER_INSIGHTS,
  formatPkrExecutive,
  type LedgerFinancialInsights,
} from "@/lib/deals";
import {
  EMPTY_PROPERTY_INVENTORY,
  type PropertyInventoryInsights,
} from "@/lib/hooks/use-executive-property-inventory";
import {
  FINANCIAL_VALUE,
  GLASS_PANEL,
  GLASS_PANEL_GLOW,
  GLASS_PANEL_GLOW_CYAN,
  GLASS_PANEL_GLOW_EMERALD,
  INNER_TILE,
  SECTION_LABEL,
} from "@/components/dashboard/dashboard-panel-styles";

type GlassGlow = "purple" | "emerald" | "cyan";

function GlassTile({
  children,
  glow = "purple",
  className = "",
  spacious = false,
}: {
  children: ReactNode;
  glow?: GlassGlow;
  className?: string;
  spacious?: boolean;
}) {
  const glowClass =
    glow === "emerald"
      ? GLASS_PANEL_GLOW_EMERALD
      : glow === "cyan"
        ? GLASS_PANEL_GLOW_CYAN
        : GLASS_PANEL_GLOW;

  const padding = spacious ? "p-5 sm:p-6" : "p-4 sm:p-5";

  return (
    <article className={`${GLASS_PANEL} flex min-h-0 flex-col ${padding} ${className}`}>
      <div aria-hidden className={glowClass} />
      <div className="relative z-[1] flex min-h-0 flex-1 flex-col">{children}</div>
    </article>
  );
}

function FinancialMetric({
  label,
  value,
  subtitle,
  loading,
  trendLabel,
  trendPositive = true,
  prominent = false,
}: {
  label: string;
  value: string;
  subtitle: string;
  loading: boolean;
  trendLabel: string;
  trendPositive?: boolean;
  prominent?: boolean;
}) {
  const TrendIcon = trendPositive ? TrendingUp : ArrowUpRight;

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-center min-w-0">
      <p className={SECTION_LABEL}>{label}</p>
      <div className={prominent ? "mt-3 min-w-0 sm:mt-4" : "mt-3 min-w-0"}>
        <p className={FINANCIAL_VALUE} title={value}>
          {loading ? "—" : value}
        </p>
        <div className="mt-2.5 flex flex-wrap items-center gap-2 sm:mt-3">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
              trendPositive
                ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-400/90"
                : "border-slate-600/40 bg-slate-800/40 text-slate-400"
            }`}
          >
            <TrendIcon className="h-3 w-3 shrink-0 opacity-80" aria-hidden />
            {loading ? "Syncing…" : trendLabel}
          </span>
          <p className="text-xs text-slate-500">{loading ? "Awaiting ledger" : subtitle}</p>
        </div>
      </div>
    </div>
  );
}

function InventorySubTile({
  label,
  metric,
  loading,
  badge,
  badgeClass,
  dotClass,
  className = "",
}: {
  label: string;
  metric: string;
  loading: boolean;
  badge: string;
  badgeClass: string;
  dotClass: string;
  className?: string;
}) {
  return (
    <div
      className={`flex min-h-0 flex-1 flex-col justify-center ${INNER_TILE} p-3 sm:p-4 ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">{label}</p>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}>
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} aria-hidden />
          {badge}
        </span>
      </div>
      <p
        className={`${FINANCIAL_VALUE} mt-2 !text-xl sm:!text-2xl`}
        title={metric}
      >
        {loading ? "—" : metric}
      </p>
    </div>
  );
}

function PropertiesInventoryPanel({
  inventory = EMPTY_PROPERTY_INVENTORY,
  loading = false,
}: {
  inventory?: PropertyInventoryInsights;
  loading?: boolean;
}) {
  const availableMetric = `${inventory.availableCount} Active`;
  const soldMetric = `${inventory.soldCount} Closed`;

  return (
    <GlassTile glow="cyan" className="h-full min-h-0">
      <p className={`${SECTION_LABEL} relative shrink-0 pt-0.5`}>Properties Inventory</p>
      <div className="relative z-[1] mt-3 flex min-h-0 flex-1 flex-col gap-3">
        <InventorySubTile
          label="Available Properties"
          metric={availableMetric}
          loading={loading}
          badge="Live Listings"
          badgeClass="border-cyan-500/25 bg-cyan-500/10 text-cyan-300"
          dotClass="bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.7)]"
        />
        <InventorySubTile
          label="Properties Sold"
          metric={soldMetric}
          loading={loading}
          badge="Asset Velocity"
          badgeClass="border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
          dotClass="bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]"
        />
      </div>
      <p className="relative z-[1] mt-2 shrink-0 text-xs text-slate-500">
        {loading
          ? "Syncing catalog…"
          : `${inventory.totalCount} total listing${inventory.totalCount === 1 ? "" : "s"} in portfolio`}
      </p>
    </GlassTile>
  );
}

function AiActionTimelineItem({ action, isLast }: { action: RecentAiAction; isLast: boolean }) {
  const styles = AI_ACTION_DOT_STYLES[action.category];

  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      <div className="relative flex shrink-0 flex-col items-center">
        <span
          className={`relative z-[1] mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${styles.dot}`}
          aria-hidden
        />
        {!isLast && (
          <span
            className={`absolute top-3 bottom-0 w-px bg-gradient-to-b ${styles.line} to-transparent`}
            aria-hidden
          />
        )}
      </div>

      <div
        className={`min-w-0 flex-1 rounded-xl border border-slate-200/80 px-3 py-2.5 dark:border-slate-800/50 ${styles.glow}`}
      >
        <div className="mb-1.5 flex items-start justify-between gap-2">
          <p className="text-xs leading-snug text-slate-700 dark:text-slate-300">{action.text}</p>
          <time className="shrink-0 rounded-full border border-slate-200 bg-white/90 px-2 py-0.5 text-[9px] font-medium tabular-nums text-slate-500 dark:border-slate-700/60 dark:bg-slate-900/80">
            {action.time}
          </time>
        </div>
      </div>
    </li>
  );
}

export function ExecutiveAnalyticsBento({
  insights = EMPTY_LEDGER_INSIGHTS,
  loading = false,
  inventory = EMPTY_PROPERTY_INVENTORY,
  inventoryLoading = false,
  className = "",
}: {
  insights?: LedgerFinancialInsights;
  loading?: boolean;
  inventory?: PropertyInventoryInsights;
  inventoryLoading?: boolean;
  className?: string;
}) {
  const salesVolume = formatPkrExecutive(insights.totalSalesVolume);
  const pendingPayouts = formatPkrExecutive(insights.pendingAgentPayouts);

  const salesTrend =
    insights.approvedDealCount > 0
      ? `${insights.approvedDealCount} approved`
      : "Awaiting deals";

  const payoutTrend =
    insights.pendingAgentPayouts > 0 ? "Outstanding" : "All settled";

  return (
    <div
      className={`grid h-full min-h-0 grid-cols-1 gap-4 lg:grid-cols-3 lg:items-stretch lg:gap-5 ${className}`}
    >
      {/* Column 1 — stacked financial metrics (50/50 split) */}
      <div className="flex h-full min-h-0 flex-col gap-3 lg:min-h-0">
        <GlassTile glow="emerald" className="min-h-0 flex-1">
          <FinancialMetric
            prominent
            label="Total Sales Volume"
            value={salesVolume}
            loading={loading}
            trendLabel={salesTrend}
            trendPositive
            subtitle={
              insights.approvedDealCount > 0
                ? "Approved ledger volume"
                : "No approved transactions yet"
            }
          />
        </GlassTile>

        <GlassTile className="min-h-0 flex-1">
          <FinancialMetric
            prominent
            label="Pending Agent Payouts"
            value={pendingPayouts}
            loading={loading}
            trendLabel={payoutTrend}
            trendPositive={insights.pendingAgentPayouts === 0}
            subtitle={
              insights.pendingAgentPayouts > 0
                ? "Unpaid approved commissions"
                : "Commission queue clear"
            }
          />
        </GlassTile>
      </div>

      {/* Column 2 — properties inventory */}
      <div className="flex h-full min-h-0 flex-col lg:min-h-0">
        <PropertiesInventoryPanel inventory={inventory} loading={inventoryLoading} />
      </div>

      {/* Column 3 — AI activity timeline */}
      <GlassTile className="flex h-full min-h-[12rem] flex-col lg:min-h-0">
        <p className={`${SECTION_LABEL} relative shrink-0 pt-0.5`}>Recent AI System Actions</p>
        <ul
          className="scrollbar-premium relative z-[1] mt-3 min-h-0 flex-1 overflow-y-auto pr-1"
          aria-label="Recent AI activity timeline"
        >
          {RECENT_AI_ACTIONS.map((action, index) => (
            <AiActionTimelineItem
              key={`${action.time}-${action.text}`}
              action={action}
              isLast={index === RECENT_AI_ACTIONS.length - 1}
            />
          ))}
        </ul>
      </GlassTile>
    </div>
  );
}
