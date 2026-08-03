"use client";

/**
 * Left panel of the handoff split view (FTLD Ticket 6): the AI's
 * extracted lead intelligence plus the AI Active / AI Paused toggle.
 */

import { useEffect, useState } from "react";
import type { Lead, LeadClassification } from "@/lib/leads";
import { setAiPaused, STAGE_LABELS } from "@/lib/leads";
import { assignLeadToAgent, fetchTeamAgents, type AgentMetrics } from "@/lib/team";
import { formatBudget } from "@/lib/tenant-context";
import { useAuth } from "@/lib/auth-context";
import { PremiumSelect } from "@/components/ui/premium-select";

const CLASSIFICATION_STYLES: Record<LeadClassification, string> = {
  VIP: "bg-[var(--color-accent)]/15 text-[var(--color-accent)]",
  Hot: "bg-[var(--error-bg)] text-[var(--error-text)]",
  Warm: "bg-[var(--warning-bg)] text-[var(--warning-text)]",
  Cold: "bg-[var(--info-bg)] text-[var(--info-text)]",
};

function DetailRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-[var(--border)] py-2 last:border-b-0">
      <dt className="text-xs uppercase tracking-wide text-[var(--text-medium)]">
        {label}
      </dt>
      <dd className="text-right text-sm text-[var(--text-high)]">{value ?? "—"}</dd>
    </div>
  );
}

export function LeadDetailsPanel({
  lead,
  currency,
}: {
  lead: Lead;
  currency?: string;
}) {
  const { claims } = useAuth();
  const isAdmin = claims?.role === "Admin";
  const [agents, setAgents] = useState<AgentMetrics[]>([]);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [assigning, setAssigning] = useState(false);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);
  const paused = lead.is_ai_paused;

  useEffect(() => {
    if (!isAdmin) return;
    void fetchTeamAgents()
      .then((data) => setAgents(data.agents.filter((a) => a.is_active)))
      .catch(() => undefined);
  }, [isAdmin]);

  async function handleAssign(agentId: string) {
    setAssignError(null);
    setAssigning(true);
    try {
      await assignLeadToAgent(lead.lead_id, agentId || null);
    } catch {
      setAssignError("Could not update the assignment. Please try again.");
    } finally {
      setAssigning(false);
    }
  }

  async function handleToggle() {
    setToggleError(null);
    setToggling(true);
    try {
      await setAiPaused(lead.lead_id, !paused);
    } catch {
      setToggleError("Could not update the AI state. Please try again.");
    } finally {
      setToggling(false);
    }
  }

  return (
    <aside className="flex flex-col gap-4 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-high)]">
            {lead.contact_info?.name ?? "Unknown contact"}
          </h2>
          <p className="font-mono text-sm text-[var(--text-medium)]">
            {lead.phone_number}
          </p>
        </div>
        {lead.classification && (
          <span
            className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${CLASSIFICATION_STYLES[lead.classification]}`}
          >
            {lead.classification}
          </span>
        )}
      </div>

      {lead.is_urgent && (
        <div className="rounded-md bg-[var(--error-bg)] px-3 py-2 text-sm font-medium text-[var(--error-text)]">
          Urgent — flagged by the AI for immediate attention
        </div>
      )}

      {/* AI handoff toggle (FTLD 6.3.2) */}
      <div className="rounded-md border border-[var(--border)] p-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[var(--text-high)]">
              {paused ? "AI Paused" : "AI Active"}
            </p>
            <p className="text-xs text-[var(--text-medium)]">
              {paused
                ? "You are handling this conversation manually."
                : "The AI is replying to this lead automatically."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!paused}
            aria-label={paused ? "Resume AI" : "Pause AI"}
            disabled={toggling}
            onClick={handleToggle}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
              paused ? "bg-[var(--text-disabled)]" : "bg-[var(--color-primary)]"
            }`}
          >
            <span
              className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                paused ? "left-1" : "left-6"
              }`}
            />
          </button>
        </div>
        {toggleError && (
          <p className="mt-2 text-xs text-[var(--error-text)]">{toggleError}</p>
        )}
      </div>

      {isAdmin && (
        <div className="rounded-md border border-[var(--border)] p-3">
          <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text-high)]">
            Assigned agent
            <PremiumSelect
              ariaLabel="Assigned agent"
              disabled={assigning}
              value={lead.assigned_agent_id ?? ""}
              onChange={(next) => void handleAssign(next)}
              options={[
                { value: "", label: "Unassigned" },
                ...agents.map((agent) => ({
                  value: agent.user_id,
                  label: agent.email ?? agent.user_id,
                })),
              ]}
            />
          </label>
          {assignError && (
            <p className="mt-2 text-xs text-[var(--error-text)]">{assignError}</p>
          )}
        </div>
      )}

      <dl>
        <DetailRow label="Intent" value={lead.intent} />
        <DetailRow label="Budget" value={formatBudget(lead.budget, currency)} />
        <DetailRow label="City" value={lead.contact_info?.city ?? null} />
        <DetailRow label="Email" value={lead.contact_info?.email ?? null} />
        <DetailRow
          label="Pipeline stage"
          value={STAGE_LABELS[lead.pipeline_status] ?? lead.pipeline_status}
        />
      </dl>
    </aside>
  );
}
