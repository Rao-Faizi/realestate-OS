"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { CommandPalette } from "@/components/dashboard/command-palette";
import { LeadDrawer } from "@/components/leads/lead-drawer";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardTopbar } from "@/components/dashboard/dashboard-topbar";
import { CommandPaletteProvider } from "@/lib/command-palette-context";
import { LeadDrawerProvider } from "@/lib/lead-drawer-context";
import { isFullBleedDashboardRoute, isLeadsGridRoute, isPropertyDetailRoute } from "@/lib/dashboard-nav";

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const fullBleed = isFullBleedDashboardRoute(pathname);
  const leadsGrid = isLeadsGridRoute(pathname);
  const propertyDetail = isPropertyDetailRoute(pathname);

  return (
    <CommandPaletteProvider>
      <LeadDrawerProvider>
        <div className="flex h-screen min-h-0 overflow-hidden bg-[var(--background)]">
          <DashboardSidebar />
      <div className="flex min-w-0 flex-1 flex-col transition-all duration-300 ease-in-out">
            <DashboardTopbar />
            <main
              className={
                fullBleed
                  ? "flex min-h-0 flex-1 flex-col overflow-hidden"
                  : "flex-1 overflow-y-auto"
              }
            >
              {fullBleed ? (
                leadsGrid ? (
                  <div className="w-full flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
                    {children}
                  </div>
                ) : propertyDetail ? (
                  <div className="flex min-h-0 w-full flex-1 flex-col">
                    {children}
                  </div>
                ) : (
                  children
                )
              ) : (
                <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">{children}</div>
              )}
            </main>
          </div>
        </div>
        <CommandPalette />
        <LeadDrawer />
      </LeadDrawerProvider>
    </CommandPaletteProvider>
  );
}
