"use client";

/**
 * Team Management — agent invites, performance metrics, lead routing
 * (FTLD Ticket 12).
 */

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { PageHeader } from "@/components/dashboard/page-header";
import { PremiumSelect } from "@/components/ui/premium-select";
import {
  assignLeadToAgent,
  fetchTeamAgents,
  inviteAgent,
  type AgentMetrics,
} from "@/lib/team";
import { subscribeToLeads, type Lead } from "@/lib/leads";
import { formatCurrency, useTenant } from "@/lib/tenant-context";

export default function TeamPage() {
  const { user, claims } = useAuth();
  const tenant = useTenant();
  const router = useRouter();
  const isAdmin = claims?.role === "Admin";
  const currency = tenant?.currency || "USD";

  const [agents, setAgents] = useState<AgentMetrics[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState("");
  const [invitePassword, setInvitePassword] = useState("");
  const [inviting, setInviting] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);
  const [resetLink, setResetLink] = useState<string | null>(null);

  const [assignBusy, setAssignBusy] = useState<string | null>(null);

  const loadAgents = useCallback(async () => {
    try {
      const data = await fetchTeamAgents();
      setAgents(data.agents);
      setError(null);
    } catch {
      setError("Could not load team metrics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (claims && !isAdmin) {
      router.replace("/dashboard");
      return;
    }
    if (!claims?.tenantId || !user || !isAdmin) return;

    void loadAgents();
    const unsub = subscribeToLeads(
      claims,
      user.uid,
      setLeads,
      () => undefined
    );
    return unsub;
  }, [claims, user, isAdmin, router, loadAgents]);

  async function handleInvite(event: React.FormEvent) {
    event.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviting(true);
    setInviteFeedback(null);
    setResetLink(null);
    try {
      const result = await inviteAgent(
        inviteEmail.trim(),
        invitePassword.trim() || undefined
      );
      setInviteEmail("");
      setInvitePassword("");
      setInviteFeedback(`Agent invited: ${result.email}`);
      setResetLink(result.password_reset_link);
      await loadAgents();
    } catch (err) {
      setInviteFeedback(err instanceof Error ? err.message : "Invite failed.");
    } finally {
      setInviting(false);
    }
  }

  async function handleAssign(leadId: string, agentId: string) {
    setAssignBusy(leadId);
    try {
      await assignLeadToAgent(leadId, agentId || null);
      await loadAgents();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not assign the lead.");
    } finally {
      setAssignBusy(null);
    }
  }

  if (!isAdmin) return null;

  const agentLabel = (id: string | null) => {
    if (!id) return "Unassigned";
    const agent = agents.find((a) => a.user_id === id);
    return agent?.email ?? id.slice(0, 8);
  };

  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        description="Invite agents, review performance, and route leads."
        icon="team"
      />

      <form
        onSubmit={handleInvite}
        className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5"
      >
        <h2 className="text-base font-semibold text-[var(--text-high)]">Invite agent</h2>
        <p className="mt-1 text-sm text-[var(--text-medium)]">
          Creates a Firebase Auth account with the Agent role. Without a dev password,
          a reset link is generated for onboarding.
        </p>
        <fieldset disabled={inviting} className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text-high)]">
            Work email
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-[var(--text-high)]">
            Dev password (optional)
            <input
              type="password"
              value={invitePassword}
              onChange={(e) => setInvitePassword(e.target.value)}
              placeholder="Min 8 chars for local testing"
              className="min-h-11 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
            />
          </label>
          {inviteFeedback && (
            <p
              role="status"
              className={`rounded-md px-3 py-2 text-sm sm:col-span-2 ${
                inviteFeedback.startsWith("Agent invited")
                  ? "bg-[var(--success-bg)] text-[var(--success-text)]"
                  : "bg-[var(--error-bg)] text-[var(--error-text)]"
              }`}
            >
              {inviteFeedback}
            </p>
          )}
          {resetLink && (
            <p className="break-all text-xs text-[var(--text-medium)] sm:col-span-2">
              Password reset link: {resetLink}
            </p>
          )}
          <button
            type="submit"
            className="min-h-11 rounded-md bg-[var(--color-primary)] px-5 text-sm font-medium text-white sm:col-span-2 sm:self-start"
          >
            {inviting ? "Inviting…" : "Send invite"}
          </button>
        </fieldset>
      </form>

      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--text-high)]">
          Agent performance
        </h2>
        {loading ? (
          <p className="mt-4 text-sm text-[var(--text-medium)]">Loading team…</p>
        ) : agents.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--text-disabled)]">
            No agents yet — invite your first team member above.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--text-medium)]">
                  <th className="px-2 py-2">Agent</th>
                  <th className="px-2 py-2">Leads</th>
                  <th className="px-2 py-2">Meetings</th>
                  <th className="px-2 py-2">Deals</th>
                  <th className="px-2 py-2">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {agents.map((agent) => (
                  <tr key={agent.user_id} className="border-b border-[var(--border)]">
                    <td className="px-2 py-2">
                      <span className="text-[var(--text-high)]">{agent.email}</span>
                      {!agent.is_active && (
                        <span className="ml-2 text-xs text-[var(--error-text)]">Inactive</span>
                      )}
                    </td>
                    <td className="px-2 py-2 font-mono">{agent.assigned_leads}</td>
                    <td className="px-2 py-2 font-mono">{agent.meetings_booked}</td>
                    <td className="px-2 py-2 font-mono">{agent.deals_closed}</td>
                    <td className="px-2 py-2 font-mono">
                      {formatCurrency(agent.revenue_generated, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--text-high)]">Lead routing</h2>
        <p className="mt-1 text-sm text-[var(--text-medium)]">
          Assign leads to agents. Agents only see leads routed to them.
        </p>
        {leads.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--text-disabled)]">No leads to route yet.</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-2">
            {leads.map((lead) => (
              <li
                key={lead.lead_id}
                className="flex flex-wrap items-center gap-3 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[var(--text-high)]">
                    {lead.contact_info?.name || lead.phone_number}
                  </p>
                  <p className="text-xs text-[var(--text-medium)]">
                    {agentLabel(lead.assigned_agent_id)}
                  </p>
                </div>
                <PremiumSelect
                  ariaLabel={`Assign agent for ${lead.contact_info?.name || lead.phone_number}`}
                  disabled={assignBusy === lead.lead_id}
                  value={lead.assigned_agent_id ?? ""}
                  onChange={(next) => void handleAssign(lead.lead_id, next)}
                  className="min-w-[10rem]"
                  options={[
                    { value: "", label: "Unassigned" },
                    ...agents
                      .filter((agent) => agent.is_active)
                      .map((agent) => ({
                        value: agent.user_id,
                        label: agent.email ?? agent.user_id,
                      })),
                  ]}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && (
        <p role="alert" className="rounded-md bg-[var(--error-bg)] px-3 py-2 text-sm text-[var(--error-text)]">
          {error}
        </p>
      )}
    </div>
  );
}
