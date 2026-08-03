"use client";

/**
 * Tenant configuration context (FTLD Ticket 8).
 *
 * One real-time subscription to this instance's tenant document
 * feeds the whole dashboard: company name, currency, timezone, and
 * white-label brand colors. Colors are injected into the CSS
 * variables as inline styles on <html>, so a hex code saved in
 * Settings repaints every button/ring/active state immediately
 * (8.3.1) — and, being inline, survives the dark/light class swap
 * (8.3.3: dark mode is independent of tenant branding).
 *
 * Zero-Hardcoding Mandate: values come exclusively from Firestore;
 * the CSS defaults in globals.css are neutral fallbacks used only
 * before the subscription delivers.
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { doc, onSnapshot, updateDoc } from "firebase/firestore";
import { getDb } from "./firebase";
import { useAuth } from "./auth-context";

/** Admin-defined working hours for the autonomous scheduler (Ticket 7). */
export interface SchedulingConfig {
  working_days: string[]; // ["Mon", ..., "Sun"]
  start_hour: number;
  end_hour: number;
  slot_minutes: number;
  max_meetings_per_day: number;
}

export const DEFAULT_SCHEDULING: SchedulingConfig = {
  working_days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
  start_hour: 9,
  end_hour: 17,
  slot_minutes: 60,
  max_meetings_per_day: 8,
};

export interface TenantConfig {
  tenant_id: string;
  company_name: string;
  currency: string;
  timezone: string;
  theme_colors?: { primary: string; secondary: string };
  scheduling?: SchedulingConfig;
  /** Optional agency net-revenue target for executive KPI rings (PKR). */
  revenue_target?: number;
}

const TenantContext = createContext<TenantConfig | null>(null);

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function applyBrandColors(colors?: { primary?: string; secondary?: string }) {
  const root = document.documentElement;
  if (colors?.primary && HEX_COLOR.test(colors.primary)) {
    root.style.setProperty("--color-primary", colors.primary);
  }
  if (colors?.secondary && HEX_COLOR.test(colors.secondary)) {
    root.style.setProperty("--color-secondary", colors.secondary);
  }
}

export function TenantProvider({ children }: { children: ReactNode }) {
  const { claims } = useAuth();
  const [tenant, setTenant] = useState<TenantConfig | null>(null);

  useEffect(() => {
    if (!claims) {
      setTenant(null);
      return;
    }
    const unsubscribe = onSnapshot(
      doc(getDb(), "tenants", claims.tenantId),
      (snapshot) => {
        if (!snapshot.exists()) return;
        const config = snapshot.data() as TenantConfig;
        setTenant(config);
        applyBrandColors(config.theme_colors);
      },
      () => {
        // Non-fatal: the UI renders with neutral fallback branding.
      }
    );
    return unsubscribe;
  }, [claims]);

  return <TenantContext.Provider value={tenant}>{children}</TenantContext.Provider>;
}

/** The live tenant configuration, or null while loading. */
export function useTenant(): TenantConfig | null {
  return useContext(TenantContext);
}

// ---------------------------------------------------------------
// Admin settings writes (validated field-by-field by Firestore
// Security Rules — see isValidTenantUpdate).
// ---------------------------------------------------------------

/** Persist working-hours settings (Admin only, enforced by rules). */
export async function saveScheduling(
  tenantId: string,
  scheduling: SchedulingConfig
): Promise<void> {
  await updateDoc(doc(getDb(), "tenants", tenantId), { scheduling });
}

export interface BrandingSettings {
  company_name: string;
  theme_colors: { primary: string; secondary: string };
  timezone: string;
  currency: string;
}

/** Persist branding & localization settings (Admin only). */
export async function saveBranding(
  tenantId: string,
  settings: BrandingSettings
): Promise<void> {
  await updateDoc(doc(getDb(), "tenants", tenantId), { ...settings });
}

/** Compact budget display, e.g. $750K (FeSD: numeric data formatting). */
export function formatBudget(budget: number | null, currency?: string): string | null {
  if (budget === null || budget === undefined) return null;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(budget);
  } catch {
    return budget.toLocaleString();
  }
}

/** Full currency display for deal/revenue figures (FTLD 11.3.3). */
export function formatCurrency(amount: number, currency?: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return amount.toLocaleString();
  }
}
