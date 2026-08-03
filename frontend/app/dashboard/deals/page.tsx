"use client";

import { useEffect, useMemo, useState } from "react";
import { Database, TrendingUp, type LucideIcon } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { FinancialInsights } from "@/components/deals/financial-insights";
import { MasterLedger } from "@/components/deals/master-ledger";
import { TAB_BAR } from "@/lib/tokens/ui-tokens";
import {
  computeLedgerInsights,
  subscribeToLedgerDeals,
  type LedgerDeal,
} from "@/lib/deals";

const DEALS_TABS: {
  id: "insights" | "ledger";
  label: string;
  icon: LucideIcon;
}[] = [
  { id: "insights", label: "Financial Insights", icon: TrendingUp },
  { id: "ledger", label: "Master Ledger", icon: Database },
];

type DealsTab = (typeof DEALS_TABS)[number]["id"];

function DealsTabBar({
  activeTab,
  onTabChange,
}: {
  activeTab: DealsTab;
  onTabChange: (tab: DealsTab) => void;
}) {
  return (
    <nav
      role="tablist"
      aria-label="Deals sections"
      className={`mb-8 ${TAB_BAR}`}
    >
      {DEALS_TABS.map((tab) => {
        const isActive = activeTab === tab.id;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onTabChange(tab.id)}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-all duration-200 ${
              isActive
                ? "border border-purple-500/20 bg-purple-500/10 text-purple-700 shadow-sm dark:text-purple-400 dark:shadow-[0_0_12px_rgba(168,85,247,0.15)]"
                : "border border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800/40 dark:hover:text-slate-200"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="whitespace-nowrap">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export default function DealsPage() {
  const { user, claims } = useAuth();
  const isAdmin = claims?.role === "Admin";

  const [activeTab, setActiveTab] = useState<DealsTab>("insights");
  const [deals, setDeals] = useState<LedgerDeal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!claims?.tenantId || !user) return;

    const unsub = subscribeToLedgerDeals(
      claims.tenantId,
      (next) => {
        setDeals(next);
        setLoading(false);
      },
      () => {
        setError("Unable to load the financial ledger.");
        setLoading(false);
      }
    );

    return () => unsub();
  }, [claims?.tenantId, user]);

  const insights = useMemo(() => computeLedgerInsights(deals), [deals]);

  if (!claims?.tenantId || !user) {
    return (
      <div className="flex w-full max-w-6xl flex-col gap-6">
        <PageHeader
          description="Manual financial ledger and commissions hub."
          icon="deals"
        />
        <p className="text-sm text-[var(--text-medium)]">Sign in to access the ledger.</p>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-6xl flex-col gap-6">
      <PageHeader
        description="Manual financial ledger and commissions hub — live Firestore sync."
        icon="deals"
      />

      <DealsTabBar activeTab={activeTab} onTabChange={setActiveTab} />

      <div role="tabpanel" className="min-w-0">
        {activeTab === "insights" ? (
          <FinancialInsights insights={insights} />
        ) : (
          <MasterLedger
            deals={deals}
            loading={loading}
            isAdmin={isAdmin}
            tenantId={claims.tenantId}
            userId={user.uid}
          />
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-md bg-[var(--error-bg)] px-3 py-2 text-sm text-[var(--error-text)]"
        >
          {error}
        </p>
      )}
    </div>
  );
}
