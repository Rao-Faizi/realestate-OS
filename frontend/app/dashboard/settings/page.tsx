"use client";

/**
 * Settings module (FTLD Tickets 8 + 14).
 * Tabbed Admin workspace: Branding & Localization | Data Management.
 */

import { useState } from "react";
import { Database, Paintbrush, type LucideIcon } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { BrandingForm } from "@/components/settings/branding-form";
import { DataManagementPanel } from "@/components/settings/data-management";
import { TAB_BAR } from "@/lib/tokens/ui-tokens";
import { useTenant } from "@/lib/tenant-context";

const SETTINGS_TABS: {
  id: "branding" | "data";
  label: string;
  icon: LucideIcon;
}[] = [
  { id: "branding", label: "Branding & Localization", icon: Paintbrush },
  { id: "data", label: "Data Management", icon: Database },
];

type SettingsTab = (typeof SETTINGS_TABS)[number]["id"];

function SettingsTabBar({
  activeTab,
  onTabChange,
}: {
  activeTab: SettingsTab;
  onTabChange: (tab: SettingsTab) => void;
}) {
  return (
    <nav
      role="tablist"
      aria-label="Settings sections"
      className={`mb-8 ${TAB_BAR}`}
    >
      {SETTINGS_TABS.map((tab) => {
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

export default function SettingsPage() {
  const { claims } = useAuth();
  const tenant = useTenant();
  const isAdmin = claims?.role === "Admin";

  const [activeTab, setActiveTab] = useState<SettingsTab>("branding");

  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        description="Branding and data management for your workspace."
        icon="settings"
      />

      {isAdmin && tenant ? (
        <>
          <SettingsTabBar activeTab={activeTab} onTabChange={setActiveTab} />

          <div role="tabpanel" className="min-w-0">
            {activeTab === "branding" ? (
              <BrandingForm tenant={tenant} />
            ) : (
              <DataManagementPanel companyName={tenant.company_name || "RealEstate-OS"} />
            )}
          </div>
        </>
      ) : (
        <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
          <p className="text-sm text-[var(--text-medium)]">
            Workspace settings are available to Admin users only.
          </p>
        </section>
      )}
    </div>
  );
}
