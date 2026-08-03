"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { IconMenu, IconSignOut } from "@/components/icons/nav-icons";
import { MobileNavDrawer } from "@/components/dashboard/mobile-nav-drawer";
import { NotificationBell } from "@/components/shared/notification-bell";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { useAuth } from "@/lib/auth-context";
import { isPipelineRoute, titleForPath, DASHBOARD_NAV, isNavActive } from "@/lib/dashboard-nav";
import { NavIcon } from "@/components/icons/nav-icons";

function currentNavIcon(pathname: string) {
  const match = DASHBOARD_NAV.find((item) => isNavActive(pathname, item.href));
  return match?.icon ?? "analytics";
}

export function DashboardTopbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { claims, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  async function handleSignOut() {
    setMobileOpen(false);
    await signOut();
    router.replace("/login");
  }

  const title = titleForPath(pathname);
  const pipeline = isPipelineRoute(pathname);

  return (
    <>
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-[var(--surface)]/95 px-4 backdrop-blur-md dark:border-slate-800 lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-high)] md:hidden"
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
          >
            <IconMenu />
          </button>
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="hidden h-9 w-9 items-center justify-center rounded-lg bg-[var(--color-primary)]/15 text-[var(--color-primary)] sm:flex">
              <NavIcon name={currentNavIcon(pathname)} />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold tracking-tight text-[var(--text-high)] sm:text-lg">
                {title}
              </h1>
              {pipeline && (
                <p className="hidden text-xs text-[var(--text-medium)] sm:block lg:hidden">
                  Drag leads between stages
                </p>
              )}
              {pipeline && (
                <p className="hidden text-xs text-[var(--text-medium)] lg:block">
                  Sales pipeline · drag leads between stages
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {claims && (
            <span className="hidden rounded-full border border-[var(--border)] bg-[var(--background)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-medium)] md:inline">
              {claims.role}
            </span>
          )}
          <div className="hidden items-center gap-2 sm:flex">
            <NotificationBell />
            <ThemeToggle />
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="hidden min-h-10 items-center gap-2 rounded-lg border border-[var(--border)] px-3 py-2 text-sm font-medium text-[var(--text-medium)] transition hover:text-[var(--text-high)] lg:inline-flex"
          >
            <IconSignOut />
            <span className="hidden md:inline">Sign out</span>
          </button>
        </div>
      </header>

      <MobileNavDrawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onSignOut={() => void handleSignOut()}
      />
    </>
  );
}
