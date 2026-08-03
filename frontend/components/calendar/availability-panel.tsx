"use client";

import { useEffect, useState } from "react";
import { PremiumSelect } from "@/components/ui/premium-select";
import { INPUT_FIELD, PANEL_CARD } from "@/lib/tokens/ui-tokens";
import {
  DAY_PILL_LABELS,
  hourLabel,
  SLOT_LENGTHS,
  WEEKDAY_KEYS,
} from "@/lib/calendar-utils";
import {
  DEFAULT_SCHEDULING,
  saveScheduling,
  useTenant,
  type SchedulingConfig,
} from "@/lib/tenant-context";

interface AvailabilityPanelProps {
  isAdmin: boolean;
}

export function AvailabilityPanel({ isAdmin }: AvailabilityPanelProps) {
  const tenant = useTenant();
  const [form, setForm] = useState<SchedulingConfig>(DEFAULT_SCHEDULING);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (tenant?.scheduling) setForm(tenant.scheduling);
  }, [tenant]);

  function toggleDay(day: string) {
    setForm((prev) => ({
      ...prev,
      working_days: prev.working_days.includes(day)
        ? prev.working_days.filter((d) => d !== day)
        : WEEKDAY_KEYS.filter((d) => prev.working_days.includes(d) || d === day),
    }));
  }

  async function handleSave() {
    if (!tenant) return;
    if (form.working_days.length === 0) {
      setFeedback({ ok: false, text: "Select at least one working day." });
      return;
    }
    if (form.start_hour >= form.end_hour) {
      setFeedback({ ok: false, text: "End time must be after start time." });
      return;
    }
    setSaving(true);
    setFeedback(null);
    try {
      await saveScheduling(tenant.tenant_id, {
        ...form,
        max_meetings_per_day: Math.min(50, Math.max(1, form.max_meetings_per_day)),
      });
      setFeedback({ ok: true, text: "Availability saved." });
    } catch {
      setFeedback({ ok: false, text: "Could not save. Check your permissions." });
    } finally {
      setSaving(false);
    }
  }

  const inputClass = `${INPUT_FIELD} h-10 w-full px-3 text-sm disabled:opacity-50`;

  return (
    <aside className={`flex flex-col ${PANEL_CARD} lg:sticky lg:top-4 lg:max-h-[calc(100vh-7rem)]`}>
      <div className="border-b border-slate-200 px-4 py-4 dark:border-slate-800">
        <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">Availability</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          AI scheduling uses these rules
          {tenant?.timezone ? ` (${tenant.timezone})` : ""}.
        </p>
      </div>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
        {!isAdmin && (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
            Only admins can edit scheduling rules.
          </p>
        )}

        <fieldset disabled={!isAdmin || saving} className="flex flex-col gap-5">
          <div>
            <span className="mb-2.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
              Working days
            </span>
            <div className="flex justify-between gap-1">
              {WEEKDAY_KEYS.map((day, i) => {
                const active = form.working_days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={active}
                    aria-label={day}
                    onClick={() => toggleDay(day)}
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold transition ${
                      active
                        ? "bg-[var(--color-primary)] text-white shadow-[0_0_12px_rgba(99,102,241,0.35)]"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500 dark:hover:border-slate-700 dark:hover:text-slate-300"
                    }`}
                  >
                    {DAY_PILL_LABELS[i]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-slate-400">Day starts at</span>
              <PremiumSelect
                ariaLabel="Day starts at"
                value={String(form.start_hour)}
                onChange={(next) => setForm((p) => ({ ...p, start_hour: Number(next) }))}
                options={Array.from({ length: 24 }, (_, hour) => ({
                  value: String(hour),
                  label: hourLabel(hour),
                }))}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-slate-400">Day ends at</span>
              <PremiumSelect
                ariaLabel="Day ends at"
                value={String(form.end_hour)}
                onChange={(next) => setForm((p) => ({ ...p, end_hour: Number(next) }))}
                options={Array.from({ length: 24 }, (_, index) => index + 1).map((hour) => ({
                  value: String(hour),
                  label: hourLabel(hour),
                }))}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-slate-400">Meeting length</span>
              <PremiumSelect
                ariaLabel="Meeting length"
                value={String(form.slot_minutes)}
                onChange={(next) =>
                  setForm((p) => ({ ...p, slot_minutes: Number(next) }))
                }
                options={SLOT_LENGTHS.map((minutes) => ({
                  value: String(minutes),
                  label: `${minutes} min`,
                }))}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-slate-400">Max meetings / day</span>
              <input
                type="number"
                min={1}
                max={50}
                value={form.max_meetings_per_day}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    max_meetings_per_day: Number(e.target.value),
                  }))
                }
                className={inputClass}
              />
            </label>
          </div>

          {feedback && (
            <p
              role="status"
              className={`rounded-lg px-3 py-2 text-xs ${
                feedback.ok
                  ? "border border-emerald-800/50 bg-emerald-950/40 text-emerald-300"
                  : "border border-red-900/50 bg-red-950/40 text-red-300"
              }`}
            >
              {feedback.text}
            </p>
          )}
        </fieldset>
      </div>

      {isAdmin && (
        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="h-11 w-full rounded-lg bg-[var(--color-primary)] text-sm font-semibold text-white shadow-lg transition hover:scale-[1.02] hover:brightness-110 active:scale-[0.98] disabled:scale-100 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Availability"}
          </button>
        </div>
      )}
    </aside>
  );
}
