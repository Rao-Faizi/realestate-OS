"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { AppLogo, NavIcon } from "@/components/icons/nav-icons";
import { useAuth } from "@/lib/auth-context";
import { DASHBOARD_NAV, isNavActive, type DashboardNavItem } from "@/lib/dashboard-nav";
import { useTenant } from "@/lib/tenant-context";

const EXECUTIVE_DASHBOARD_HREF = "/dashboard";

const SIDEBAR_LINK_BASE =
  "group flex min-h-11 items-center rounded-lg border-l-2 py-2.5 text-sm font-medium transition-all duration-300 ease-in-out";
const SIDEBAR_ICON_BASE =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition";

function sidebarLinkStyles(
  href: string,
  active: boolean,
  expanded: boolean
): { link: string; icon: string } {
  // Collapsed on tablet; always fully padded / left-aligned on desktop (lg+)
  const layout = expanded
    ? "gap-3 justify-start pl-[10px] pr-3"
    : "gap-0 justify-center px-0 border-l-transparent lg:gap-3 lg:justify-start lg:pl-[10px] lg:pr-3";

  if (active) {
    return {
      link: `${SIDEBAR_LINK_BASE} ${layout} border-l-transparent bg-[var(--color-primary)]/15 text-[var(--text-high)] ring-1 ring-[var(--color-primary)]/35`,
      icon: `${SIDEBAR_ICON_BASE} bg-[var(--color-primary)]/20 text-[var(--color-primary)]`,
    };
  }

  if (href === EXECUTIVE_DASHBOARD_HREF) {
    return {
      link: `${SIDEBAR_LINK_BASE} ${layout} ${
        expanded
          ? "border-l-emerald-500/50 text-emerald-400 shadow-[-3px_0_14px_rgba(52,211,153,0.18)] hover:border-l-emerald-400/70 hover:bg-emerald-500/[0.06] hover:text-emerald-300"
          : "text-emerald-400 hover:bg-emerald-500/[0.06] hover:text-emerald-300 lg:border-l-emerald-500/50 lg:shadow-[-3px_0_14px_rgba(52,211,153,0.18)] lg:hover:border-l-emerald-400/70"
      }`,
      icon: `${SIDEBAR_ICON_BASE} bg-emerald-500/10 text-emerald-400 group-hover:text-emerald-300`,
    };
  }

  return {
    link: `${SIDEBAR_LINK_BASE} ${layout} border-l-transparent text-[var(--text-medium)] hover:bg-[var(--background)] hover:text-[var(--text-high)]`,
    icon: `${SIDEBAR_ICON_BASE} bg-[var(--background)] text-[var(--text-medium)] group-hover:text-[var(--text-high)]`,
  };
}

function SidebarLink({
  href,
  label,
  icon,
  active,
  expanded,
}: {
  href: string;
  label: string;
  icon: DashboardNavItem["icon"];
  active: boolean;
  expanded: boolean;
}) {
  const styles = sidebarLinkStyles(href, active, expanded);

  return (
    <Link href={href} className={styles.link} title={label}>
      <span className={styles.icon}>
        <NavIcon name={icon} />
      </span>
      <span
        className={`truncate transition-all duration-300 ease-in-out ${
          expanded
            ? "max-w-[12rem] opacity-100"
            : "max-w-0 overflow-hidden opacity-0 lg:max-w-[12rem] lg:opacity-100"
        }`}
      >
        {label}
      </span>
    </Link>
  );
}

function NavSection({
  title,
  items,
  pathname,
  expanded,
}: {
  title?: string;
  items: typeof DASHBOARD_NAV;
  pathname: string;
  expanded: boolean;
}) {
  if (items.length === 0) return null;
  return (
    <div className="flex flex-col gap-1">
      {title && (
        <p
          className={`px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-disabled)] transition-all duration-300 ease-in-out ${
            expanded
              ? "max-h-6 opacity-100"
              : "max-h-0 overflow-hidden opacity-0 lg:max-h-6 lg:opacity-100"
          }`}
        >
          {title}
        </p>
      )}
      {items.map((item) => (
        <SidebarLink
          key={item.href}
          href={item.href}
          label={item.label}
          icon={item.icon}
          active={isNavActive(pathname, item.href)}
          expanded={expanded}
        />
      ))}
    </div>
  );
}

/**
 * Persistent left sidebar:
 * - Mobile (< md): hidden (hamburger drawer)
 * - Tablet (md–lg): icon-only collapsible mini rail (collapsed by default)
 * - Desktop (lg+): fully expanded premium layout
 */
export function DashboardSidebar() {
  const pathname = usePathname();
  const tenant = useTenant();
  const { claims } = useAuth();
  const isAdmin = claims?.role === "Admin";

  /** Collapsed by default on tablet; desktop always renders expanded via `lg:` classes. */
  const [isExpanded, setIsExpanded] = useState(false);

  const visible = DASHBOARD_NAV.filter((item) => !item.adminOnly || isAdmin);
  const mainItems = visible.filter((item) => item.section === "main");
  const adminItems = visible.filter((item) => item.section === "admin");

  const companyInitials = (tenant?.company_name || "RE")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <aside
      className={`relative hidden h-full shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-all duration-300 ease-in-out md:flex ${
        isExpanded ? "md:w-64" : "md:w-20"
      } lg:w-64`}
    >
      <div
        className={`flex h-16 shrink-0 items-center border-b border-slate-200 transition-all duration-300 ease-in-out dark:border-slate-800 ${
          isExpanded ? "gap-3 px-4" : "justify-center px-2 lg:gap-3 lg:px-4"
        }`}
      >
        <AppLogo className="h-10 w-10 shrink-0" />
        <div
          className={`min-w-0 overflow-hidden transition-all duration-300 ease-in-out ${
            isExpanded
              ? "max-w-[10rem] opacity-100"
              : "max-w-0 opacity-0 lg:max-w-[10rem] lg:opacity-100"
          }`}
        >
          <p className="truncate text-sm font-semibold text-[var(--text-high)]">
            {tenant?.company_name || "RealEstate-OS"}
          </p>
          <p className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-medium)]">
            {claims?.role ?? "CRM"}
          </p>
        </div>
        <span
          className={`ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]/15 text-xs font-bold text-[var(--color-primary)] transition-all duration-300 ease-in-out ${
            isExpanded
              ? "opacity-100"
              : "pointer-events-none absolute opacity-0 lg:pointer-events-auto lg:relative lg:opacity-100"
          }`}
        >
          {companyInitials}
        </span>
      </div>

      <nav
        className={`flex flex-1 flex-col gap-6 overflow-y-auto overflow-x-hidden transition-all duration-300 ease-in-out ${
          isExpanded ? "p-3" : "p-2 lg:p-3"
        }`}
        aria-label="Dashboard"
      >
        <NavSection items={mainItems} pathname={pathname} expanded={isExpanded} />
        {adminItems.length > 0 && (
          <NavSection
            title="Administration"
            items={adminItems}
            pathname={pathname}
            expanded={isExpanded}
          />
        )}
      </nav>

      {/* Tablet-only floating expand/collapse control */}
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        className="absolute -right-3 top-6 z-50 hidden cursor-pointer rounded-full border border-slate-800 bg-slate-900 p-1 text-slate-400 shadow-xl transition-all duration-300 ease-in-out hover:text-white md:inline-flex lg:hidden"
        aria-label={isExpanded ? "Collapse sidebar" : "Expand sidebar"}
        aria-expanded={isExpanded}
      >
        {isExpanded ? (
          <ChevronLeft className="h-4 w-4 transition-transform duration-300 ease-in-out" />
        ) : (
          <ChevronRight className="h-4 w-4 transition-transform duration-300 ease-in-out" />
        )}
      </button>
    </aside>
  );
}
