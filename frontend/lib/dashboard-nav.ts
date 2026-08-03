import type { NavIconKey } from "@/components/icons/nav-icons";

export interface DashboardNavItem {
  href: string;
  label: string;
  icon: NavIconKey;
  adminOnly?: boolean;
  section?: "main" | "admin";
}

export const DASHBOARD_NAV: DashboardNavItem[] = [
  { href: "/dashboard", label: "Executive Dashboard", icon: "analytics", section: "main" },
  { href: "/dashboard/pipeline", label: "Pipeline", icon: "pipeline", section: "main" },
  { href: "/dashboard/leads", label: "Lead Intelligence", icon: "leads", section: "main" },
  { href: "/dashboard/properties", label: "Properties", icon: "properties", section: "main" },
  { href: "/dashboard/calendar", label: "Smart Scheduling", icon: "calendar", section: "main" },
  { href: "/dashboard/settings", label: "Settings", icon: "settings", section: "main" },
  { href: "/dashboard/health", label: "System Health", icon: "health", section: "main" },
  { href: "/dashboard/deals", label: "Deals", icon: "deals", section: "admin" },
  { href: "/dashboard/team", label: "Team", icon: "team", adminOnly: true, section: "admin" },
  { href: "/dashboard/audit-logs", label: "Audit Logs", icon: "audit", adminOnly: true, section: "admin" },
];

export const ROUTE_TITLES: Record<string, string> = {
  "/dashboard": "Executive Dashboard",
  "/dashboard/pipeline": "Pipeline",
  "/dashboard/leads": "Lead Intelligence",
  "/dashboard/properties": "Properties",
  "/dashboard/calendar": "Smart Scheduling",
  "/dashboard/settings": "Settings",
  "/dashboard/health": "System Health",
  "/dashboard/deals": "Financial Ledger",
  "/dashboard/team": "Team",
  "/dashboard/audit-logs": "Audit Logs",
};

export function isNavActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  if (href === "/dashboard/pipeline") {
    return pathname === "/dashboard/pipeline" || pathname.startsWith("/dashboard/pipeline/");
  }
  if (href === "/dashboard/leads") {
    return pathname === "/dashboard/leads" || pathname.startsWith("/dashboard/leads/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function titleForPath(pathname: string): string {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (pathname.startsWith("/dashboard/leads/")) return "Lead Conversation";
  if (pathname.startsWith("/dashboard/properties/")) return "Property Detail";
  return "Dashboard";
}

export function isExecutiveDashboardRoute(pathname: string): boolean {
  return pathname === "/dashboard";
}

export function isPipelineRoute(pathname: string): boolean {
  return pathname === "/dashboard/pipeline" || pathname.startsWith("/dashboard/pipeline/");
}

export function isLeadsGridRoute(pathname: string): boolean {
  return pathname === "/dashboard/leads";
}

export function isPropertyDetailRoute(pathname: string): boolean {
  return /^\/dashboard\/properties\/[^/]+$/.test(pathname);
}

export function isFullBleedDashboardRoute(pathname: string): boolean {
  return (
    isExecutiveDashboardRoute(pathname) ||
    isPipelineRoute(pathname) ||
    isLeadsGridRoute(pathname) ||
    isPropertyDetailRoute(pathname)
  );
}
