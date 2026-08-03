"use client";

/**
 * Branding & localization settings (FTLD Ticket 8): company name,
 * white-label colors, timezone, and default currency. Saving writes
 * the tenant document; the TenantProvider's live subscription then
 * repaints the CSS variables instantly (8.3.1) and the AI engine
 * picks up the currency on its next turn (8.3.2).
 */

import { useEffect, useMemo, useState } from "react";
import { PremiumSelect } from "@/components/ui/premium-select";
import {
  saveBranding,
  type BrandingSettings,
  type TenantConfig,
} from "@/lib/tenant-context";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

const COMMON_CURRENCIES = [
  "USD", "EUR", "GBP", "AED", "SAR", "PKR", "INR", "CAD",
  "AUD", "JPY", "CNY", "TRY", "EGP", "QAR", "KWD", "BHD",
];

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  const valid = HEX_COLOR.test(value);
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text-high)]">
      {label}
      <span className="flex items-center gap-2">
        <input
          type="color"
          value={valid ? value : "#000000"}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${label} picker`}
          className="h-11 w-14 cursor-pointer rounded-md border border-[var(--border)] bg-[var(--background)] p-1"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value.trim())}
          placeholder="Primary hex"
          maxLength={7}
          className={`min-h-11 w-28 rounded-md border bg-[var(--background)] px-3 font-mono text-sm ${
            valid ? "border-[var(--border)]" : "border-[var(--error-text)]"
          }`}
        />
      </span>
    </label>
  );
}

export function BrandingForm({ tenant }: { tenant: TenantConfig }) {
  const [form, setForm] = useState<BrandingSettings>({
    company_name: tenant.company_name,
    theme_colors: {
      primary: tenant.theme_colors?.primary ?? "",
      secondary: tenant.theme_colors?.secondary ?? "",
    },
    timezone: tenant.timezone,
    currency: tenant.currency,
  });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Refresh the form when another Admin's live update arrives.
  useEffect(() => {
    setForm({
      company_name: tenant.company_name,
      theme_colors: {
        primary: tenant.theme_colors?.primary ?? "",
        secondary: tenant.theme_colors?.secondary ?? "",
      },
      timezone: tenant.timezone,
      currency: tenant.currency,
    });
  }, [tenant]);

  const timezones = useMemo<string[]>(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return ["UTC", "America/New_York", "America/Chicago", "Europe/London", "Asia/Dubai", "Asia/Karachi"];
    }
  }, []);

  const currencies = useMemo(() => {
    return COMMON_CURRENCIES.includes(form.currency)
      ? COMMON_CURRENCIES
      : [form.currency, ...COMMON_CURRENCIES];
  }, [form.currency]);

  async function handleSave() {
    if (!form.company_name.trim()) {
      setFeedback({ ok: false, text: "Company name cannot be empty." });
      return;
    }
    if (
      !HEX_COLOR.test(form.theme_colors.primary) ||
      !HEX_COLOR.test(form.theme_colors.secondary)
    ) {
      setFeedback({ ok: false, text: "Colors must be 6-digit hex codes." });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await saveBranding(tenant.tenant_id, {
        ...form,
        company_name: form.company_name.trim(),
      });
      setFeedback({ ok: true, text: "Branding saved — the new look is already live." });
    } catch {
      setFeedback({
        ok: false,
        text: "Could not save the settings. Check your permissions and try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="text-base font-semibold text-[var(--text-high)]">
        Branding & Localization
      </h2>
      <p className="mt-1 text-sm text-[var(--text-medium)]">
        White-label colors apply to the dashboard instantly. The AI uses the
        default currency when discussing budgets and prices on WhatsApp.
      </p>

      <fieldset disabled={saving} className="mt-5 flex flex-col gap-5">
        <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text-high)]">
          Company name
          <input
            type="text"
            value={form.company_name}
            maxLength={100}
            onChange={(e) => setForm((p) => ({ ...p, company_name: e.target.value }))}
            className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ColorField
            label="Primary color"
            value={form.theme_colors.primary}
            onChange={(hex) =>
              setForm((p) => ({
                ...p,
                theme_colors: { ...p.theme_colors, primary: hex },
              }))
            }
          />
          <ColorField
            label="Secondary color"
            value={form.theme_colors.secondary}
            onChange={(hex) =>
              setForm((p) => ({
                ...p,
                theme_colors: { ...p.theme_colors, secondary: hex },
              }))
            }
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text-high)]">
            Timezone
            <PremiumSelect
              ariaLabel="Timezone"
              value={form.timezone}
              onChange={(timezone) => setForm((p) => ({ ...p, timezone }))}
              options={timezones.map((tz) => ({ value: tz, label: tz }))}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text-high)]">
            Default currency
            <PremiumSelect
              ariaLabel="Default currency"
              value={form.currency}
              onChange={(currency) => setForm((p) => ({ ...p, currency }))}
              options={currencies.map((code) => ({ value: code, label: code }))}
            />
          </label>
        </div>

        {feedback && (
          <p
            role="status"
            className={`rounded-md px-3 py-2 text-sm ${
              feedback.ok
                ? "bg-[var(--success-bg)] text-[var(--success-text)]"
                : "bg-[var(--error-bg)] text-[var(--error-text)]"
            }`}
          >
            {feedback.text}
          </p>
        )}

        <button
          type="button"
          onClick={handleSave}
          className="min-h-11 self-start rounded-md bg-[var(--color-primary)] px-5 text-sm font-medium text-white transition-opacity disabled:opacity-50"
        >
          {saving ? "Saving..." : "Save branding"}
        </button>
      </fieldset>
    </section>
  );
}
