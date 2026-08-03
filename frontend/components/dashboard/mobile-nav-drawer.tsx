"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconClose, IconSignOut, NavIcon } from "@/components/icons/nav-icons";
import { NotificationBell } from "@/components/shared/notification-bell";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { useAuth } from "@/lib/auth-context";
import { DASHBOARD_NAV, isNavActive, type DashboardNavItem } from "@/lib/dashboard-nav";
import { useTenant } from "@/lib/tenant-context";

function MobileNavLink({
  item,
  active,
  onNavigate,
}: {
  item: DashboardNavItem;
  active: boolean;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={`flex min-h-12 items-center gap-3 rounded-xl px-4 py-3 text-base font-medium transition ${
        active
          ? "bg-[var(--color-primary)]/15 text-[var(--text-high)] ring-1 ring-[var(--color-primary)]/35"
          : "text-[var(--text-medium)] hover:bg-[var(--background)] hover:text-[var(--text-high)]"
      }`}
    >
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-lg ${
          active
            ? "bg-[var(--color-primary)]/20 text-[var(--color-primary)]"
            : "bg-[var(--background)] text-[var(--text-medium)]"
        }`}
      >
        <NavIcon name={item.icon} />
      </span>
      {item.label}
    </Link>
  );
}

export function MobileNavDrawer({
  open,
  onClose,
  onSignOut,
}: {
  open: boolean;
  onClose: () => void;
  onSignOut: () => void;
}) {
  const pathname = usePathname();
  const tenant = useTenant();
  const { claims } = useAuth();
  const isAdmin = claims?.role === "Admin";

  const visible = DASHBOARD_NAV.filter((item) => !item.adminOnly || isAdmin);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
      <button
        type="button"
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        aria-label="Close navigation menu"
        onClick={onClose}
      />
      <aside
        className="absolute inset-y-0 right-0 flex w-[min(100%,20rem)] animate-[slideIn_0.25s_ease-out] flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-4">
          <div className="min-w-0">
            <p className="truncate font-semibold text-[var(--text-high)]">
              {tenant?.company_name || "RealEstate-OS"}
            </p>
            {claims && (
              <p className="text-xs uppercase tracking-wider text-[var(--text-medium)]">
                {claims.role}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-high)]"
            aria-label="Close menu"
          >
            <IconClose />
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto p-4" aria-label="Mobile">
          {visible.map((item) => (
            <MobileNavLink
              key={item.href}
              item={item}
              active={isNavActive(pathname, item.href)}
              onNavigate={onClose}
            />
          ))}
        </nav>

        <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] p-4">
          <div className="flex items-center gap-2">
            <NotificationBell />
            <ThemeToggle />
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-medium text-[var(--text-high)]"
          >
            <IconSignOut />
            Sign out
          </button>
        </div>
      </aside>
    </div>
  );
}
