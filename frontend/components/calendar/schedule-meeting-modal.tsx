"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarPlus, Loader2, X } from "lucide-react";
import { PremiumSelect } from "@/components/ui/premium-select";
import { useAuth } from "@/lib/auth-context";
import { hourLabel, SLOT_LENGTHS } from "@/lib/calendar-utils";
import { subscribeToLeads, type Lead } from "@/lib/leads";
import { createMeeting, type MeetingType } from "@/lib/meetings";
import {
  DEFAULT_SCHEDULING,
  useTenant,
  type SchedulingConfig,
} from "@/lib/tenant-context";
import { INPUT_FIELD_XL, MODAL_SHELL } from "@/lib/tokens/ui-tokens";

const inputClass = `${INPUT_FIELD_XL} w-full px-3 py-2.5 text-sm`;

interface ScheduleMeetingModalProps {
  open: boolean;
  initialDate: Date;
  onClose: () => void;
  onScheduled?: () => void;
}

function toDateInputValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildTimeOptions(scheduling: SchedulingConfig): { value: string; label: string }[] {
  const start = scheduling.start_hour;
  const end = scheduling.end_hour;
  const step = Math.min(60, Math.max(15, scheduling.slot_minutes || 30));
  const options: { value: string; label: string }[] = [];

  for (let minutes = start * 60; minutes < end * 60; minutes += step) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    const value = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    const date = new Date();
    date.setHours(h, m, 0, 0);
    options.push({
      value,
      label: date.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      }),
    });
  }

  if (options.length === 0) {
    for (let h = 9; h < 17; h++) {
      options.push({
        value: `${String(h).padStart(2, "0")}:00`,
        label: hourLabel(h),
      });
    }
  }

  return options;
}

function leadDisplayName(lead: Lead): string {
  return lead.contact_info.name?.trim() || lead.contact_info.phone || "Unnamed lead";
}

function leadOptionLabel(lead: Lead): string {
  const name = leadDisplayName(lead);
  const stage = lead.pipeline_status;
  return `${name} · ${stage}`;
}

export function ScheduleMeetingModal({
  open,
  initialDate,
  onClose,
  onScheduled,
}: ScheduleMeetingModalProps) {
  const { claims, user } = useAuth();
  const tenant = useTenant();
  const scheduling = tenant?.scheduling ?? DEFAULT_SCHEDULING;

  const [visible, setVisible] = useState(false);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [leadId, setLeadId] = useState("");
  const [title, setTitle] = useState("");
  const [dateValue, setDateValue] = useState(() => toDateInputValue(initialDate));
  const [timeValue, setTimeValue] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(String(scheduling.slot_minutes || 60));
  const [meetingType, setMeetingType] = useState<MeetingType>("Physical");

  const timeOptions = useMemo(() => buildTimeOptions(scheduling), [scheduling]);

  useEffect(() => {
    if (!open) {
      setVisible(false);
      return;
    }

    const options = buildTimeOptions(scheduling);
    setError(null);
    setSaving(false);
    setLeadId("");
    setTitle("");
    setDateValue(toDateInputValue(initialDate));
    setDurationMinutes(String(scheduling.slot_minutes || 60));
    setMeetingType("Physical");
    setTimeValue(options[0]?.value ?? "09:00");
    requestAnimationFrame(() => setVisible(true));
  }, [open, initialDate, scheduling]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !saving) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, saving, onClose]);

  useEffect(() => {
    if (!open || !claims || !user) {
      setLeads([]);
      setLeadsLoading(false);
      return;
    }

    setLeadsLoading(true);
    return subscribeToLeads(
      claims,
      user.uid,
      (next) => {
        setLeads(next.filter((lead) => lead.is_active !== false));
        setLeadsLoading(false);
      },
      () => {
        setLeads([]);
        setLeadsLoading(false);
      }
    );
  }, [open, claims, user]);

  const leadOptions = useMemo(
    () =>
      leads.map((lead) => ({
        value: lead.lead_id,
        label: leadOptionLabel(lead),
      })),
    [leads]
  );

  const selectedLead = useMemo(
    () => leads.find((lead) => lead.lead_id === leadId) ?? null,
    [leads, leadId]
  );

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving || !claims || !user) return;

    if (!leadId || !selectedLead) {
      setError("Select a lead for this meeting.");
      return;
    }
    if (!dateValue || !timeValue) {
      setError("Pick a date and start time.");
      return;
    }

    const [hours, minutes] = timeValue.split(":").map(Number);
    const scheduledAt = new Date(dateValue);
    scheduledAt.setHours(hours || 0, minutes || 0, 0, 0);

    if (Number.isNaN(scheduledAt.getTime())) {
      setError("Enter a valid date and time.");
      return;
    }
    if (scheduledAt.getTime() < Date.now() - 60_000) {
      setError("Choose a time in the future.");
      return;
    }

    const duration = Number(durationMinutes);
    if (!duration || duration < 15) {
      setError("Meeting length must be at least 15 minutes.");
      return;
    }

    const leadName = leadDisplayName(selectedLead);
    const defaultTitle =
      meetingType === "Online"
        ? `Virtual meeting with ${leadName}`
        : `Property tour with ${leadName}`;

    setSaving(true);
    setError(null);

    try {
      await createMeeting({
        tenantId: claims.tenantId,
        userId: user.uid,
        leadId: selectedLead.lead_id,
        leadName,
        leadEmail: selectedLead.contact_info.email ?? null,
        assignedAgentId: selectedLead.assigned_agent_id ?? user.uid,
        scheduledAt,
        type: meetingType,
        title: title.trim() || defaultTitle,
        durationMinutes: duration,
      });
      onScheduled?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not schedule the meeting.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Close schedule meeting form"
        onClick={() => !saving && onClose()}
        className={`absolute inset-0 bg-slate-950/50 backdrop-blur-sm transition-opacity duration-300 dark:bg-black/70 ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-meeting-title"
        className={`relative z-10 flex max-h-[min(94vh,720px)] w-full max-w-lg flex-col transition-all duration-300 sm:max-w-xl ${MODAL_SHELL} rounded-t-2xl sm:rounded-2xl ${
          visible ? "translate-y-0 scale-100 opacity-100" : "translate-y-4 scale-95 opacity-0 sm:translate-y-0"
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6 sm:py-5 dark:border-slate-800/80">
          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-100 text-purple-700 dark:bg-purple-500/15 dark:text-purple-300">
                <CalendarPlus className="h-4 w-4" aria-hidden />
              </span>
              <h2
                id="schedule-meeting-title"
                className="text-lg font-extrabold text-slate-900 dark:text-white"
              >
                Schedule Meeting
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Book a property tour or client call
              {tenant?.timezone ? ` · ${tenant.timezone}` : ""}.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !saving && onClose()}
            aria-label="Close"
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-4 overflow-y-auto px-4 py-4 sm:space-y-5 sm:px-6 sm:py-5">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                Lead
              </span>
              <PremiumSelect
                ariaLabel="Select lead"
                value={leadId}
                onChange={setLeadId}
                options={leadOptions}
                disabled={leadsLoading || saving}
                placeholder={leadsLoading ? "Loading leads…" : "Select a lead…"}
              />
              {!leadsLoading && leadOptions.length === 0 && (
                <p className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-400/90">
                  No active leads found. Add a lead in CRM first.
                </p>
              )}
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                Meeting title <span className="font-normal text-slate-400">(optional)</span>
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={saving}
                className={inputClass}
                placeholder="e.g. DHA Phase 6 villa walkthrough"
              />
            </label>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Date
                </span>
                <input
                  type="date"
                  value={dateValue}
                  onChange={(e) => setDateValue(e.target.value)}
                  disabled={saving}
                  className={inputClass}
                />
              </label>

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Start time
                </span>
                <PremiumSelect
                  ariaLabel="Start time"
                  value={timeValue}
                  onChange={setTimeValue}
                  options={timeOptions}
                  disabled={saving}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Duration
                </span>
                <PremiumSelect
                  ariaLabel="Meeting duration"
                  value={durationMinutes}
                  onChange={setDurationMinutes}
                  options={SLOT_LENGTHS.map((mins) => ({
                    value: String(mins),
                    label: `${mins} min`,
                  }))}
                  disabled={saving}
                />
              </label>

              <fieldset className="block">
                <legend className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
                  Meeting type
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  {(["Physical", "Online"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      disabled={saving}
                      aria-pressed={meetingType === type}
                      onClick={() => setMeetingType(type)}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                        meetingType === type
                          ? "border-purple-500/40 bg-purple-50 text-purple-800 dark:border-purple-500/40 dark:bg-purple-500/15 dark:text-purple-200"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400 dark:hover:border-slate-700"
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
              >
                {error}
              </p>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-slate-200 px-4 py-4 sm:flex-row sm:justify-end sm:px-6 dark:border-slate-800/80">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || leadsLoading || leadOptions.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-medium text-white shadow-[0_0_20px_rgba(139,92,246,0.2)] transition hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Scheduling…
                </>
              ) : (
                <>
                  <CalendarPlus className="h-4 w-4" aria-hidden />
                  Confirm Meeting
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
