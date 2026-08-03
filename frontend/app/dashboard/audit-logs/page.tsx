"use client";

/**
 * Compliance audit trail viewer (FTLD Ticket 15.3.4).
 * Admin-only — Agents are redirected to the dashboard.
 */

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { PremiumSelect } from "@/components/ui/premium-select";
import {
  deleteProperty,
  fetchAuditLogs,
  type AuditLogEntry,
} from "@/lib/api";
import { exportLeadsCsv } from "@/lib/export";

const ACTION_TYPES = [
  "",
  "LOGIN",
  "DATA_EXPORT",
  "PROPERTY_CREATE",
  "PROPERTY_DELETE",
  "PROPERTY_STATUS_CHANGE",
  "TENANT_SUSPENDED",
  "CHAT_ACCESS_BLOCKED",
  "AUDIT_LOG_QUERY",
];

function formatTimestamp(value?: string): string {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

export default function AuditLogsPage() {
  const { claims } = useAuth();
  const router = useRouter();
  const isAdmin = claims?.role === "Admin";

  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actorId, setActorId] = useState("");
  const [actionType, setActionType] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [exporting, setExporting] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAuditLogs({
        actor_id: actorId || undefined,
        action_type: actionType || undefined,
        start_date: startDate ? new Date(startDate).toISOString() : undefined,
        end_date: endDate
          ? new Date(`${endDate}T23:59:59`).toISOString()
          : undefined,
        limit: 100,
      });
      setEntries(data);
    } catch {
      setError("Could not load audit logs. Check your permissions and try again.");
    } finally {
      setLoading(false);
    }
  }, [actorId, actionType, startDate, endDate]);

  useEffect(() => {
    if (claims && !isAdmin) {
      router.replace("/dashboard");
      return;
    }
    if (isAdmin) {
      void loadLogs();
    }
  }, [claims, isAdmin, router, loadLogs]);

  async function handleExport() {
    setExporting(true);
    try {
      const blob = await exportLeadsCsv();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `leads-export-${Date.now()}.csv`;
      anchor.click();
      URL.revokeObjectURL(url);
      await loadLogs();
    } catch {
      setError("Export failed. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        description="Compliance trail of sensitive actions across your tenant."
        icon="audit"
        actions={
          <button
            type="button"
            onClick={handleExport}
            disabled={exporting}
            className="min-h-10 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--text-high)] disabled:opacity-50"
          >
            {exporting ? "Exporting…" : "Export Leads (CSV)"}
          </button>
        }
      />

      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--text-high)]">Filters</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text-high)]">
            Actor ID
            <input
              value={actorId}
              onChange={(e) => setActorId(e.target.value)}
              placeholder="Firebase uid"
              className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm font-normal"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text-high)]">
            Action type
            <PremiumSelect
              ariaLabel="Action type"
              value={actionType}
              onChange={setActionType}
              options={ACTION_TYPES.map((type) => ({
                value: type,
                label: type || "All actions",
              }))}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text-high)]">
            From
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm font-normal"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text-high)]">
            To
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm font-normal"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() => void loadLogs()}
          className="mt-4 min-h-11 rounded-md bg-[var(--color-primary)] px-5 text-sm font-medium text-white"
        >
          Apply filters
        </button>
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-md bg-[var(--error-bg)] px-3 py-2 text-sm text-[var(--error-text)]"
        >
          {error}
        </p>
      )}

      <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-[var(--border)] bg-[var(--background)]">
            <tr>
              <th className="px-4 py-3 font-semibold text-[var(--text-high)]">Time</th>
              <th className="px-4 py-3 font-semibold text-[var(--text-high)]">Actor</th>
              <th className="px-4 py-3 font-semibold text-[var(--text-high)]">Role</th>
              <th className="px-4 py-3 font-semibold text-[var(--text-high)]">Action</th>
              <th className="px-4 py-3 font-semibold text-[var(--text-high)]">Resource</th>
              <th className="px-4 py-3 font-semibold text-[var(--text-high)]">Result</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-medium)]">
                  Loading audit trail…
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[var(--text-medium)]">
                  No audit entries match your filters.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr
                  key={entry.log_id ?? `${entry.timestamp}-${entry.action_type}`}
                  className="border-b border-[var(--border)] last:border-0"
                >
                  <td className="whitespace-nowrap px-4 py-3 text-[var(--text-medium)]">
                    {formatTimestamp(entry.timestamp)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--text-high)]">
                    {entry.actor_id ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-medium)]">
                    {entry.actor_role ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-high)]">
                    {entry.action_type ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-[var(--text-medium)]">
                    {entry.resource_type}
                    {entry.resource_id ? ` / ${entry.resource_id}` : ""}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-semibold ${
                        entry.result === "BLOCKED"
                          ? "bg-[var(--error-bg)] text-[var(--error-text)]"
                          : entry.result === "ALLOWED"
                            ? "bg-[var(--success-bg)] text-[var(--success-text)]"
                            : "bg-[var(--background)] text-[var(--text-medium)]"
                      }`}
                    >
                      {entry.result ?? "—"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
