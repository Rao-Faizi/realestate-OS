/**
 * Team management API (FTLD Ticket 12).
 */

import { getFirebaseAuth } from "./firebase";

const REQUEST_FAILED = "The request could not be completed. Please try again.";

function backendBaseUrl(): string {
  const base = process.env.NEXT_PUBLIC_BACKEND_API_URL;
  if (!base) {
    throw new Error("NEXT_PUBLIC_BACKEND_API_URL is not configured for this instance.");
  }
  return base.replace(/\/$/, "");
}

async function authedJson<T>(
  method: "GET" | "POST" | "PATCH",
  path: string,
  body?: unknown
): Promise<T> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error("Your session has expired. Please sign in again.");
  const token = await user.getIdToken();
  const response = await fetch(`${backendBaseUrl()}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    let detail = REQUEST_FAILED;
    try {
      const payload = (await response.json()) as { detail?: string };
      if (typeof payload.detail === "string") detail = payload.detail;
    } catch {
      /* keep generic */
    }
    throw new Error(detail);
  }
  return (await response.json()) as T;
}

export interface AgentMetrics {
  user_id: string;
  email: string | null;
  is_active: boolean;
  assigned_leads: number;
  meetings_booked: number;
  deals_closed: number;
  revenue_generated: number;
}

export interface TeamAgentsResponse {
  agents: AgentMetrics[];
  currency: string;
}

export interface InviteAgentResult {
  user_id: string;
  email: string;
  password_reset_link: string | null;
}

export async function fetchTeamAgents(): Promise<TeamAgentsResponse> {
  return authedJson<TeamAgentsResponse>("GET", "/api/crm/agents");
}

export async function inviteAgent(
  email: string,
  password?: string
): Promise<InviteAgentResult> {
  return authedJson<InviteAgentResult>("POST", "/api/crm/agents/invite", {
    email,
    ...(password ? { password } : {}),
  });
}

export async function assignLeadToAgent(
  leadId: string,
  assignedAgentId: string | null
): Promise<void> {
  await authedJson("PATCH", `/api/crm/leads/${encodeURIComponent(leadId)}/assignment`, {
    assigned_agent_id: assignedAgentId,
  });
}
