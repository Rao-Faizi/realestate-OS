/**
 * Lead types and real-time Firestore access for the Kanban board
 * (FTLD Ticket 4).
 *
 * Queries are always scoped by tenant_id — and additionally by
 * assigned_agent_id for Agents — matching the Firestore Security
 * Rules exactly (FTLD 4.3.5).
 */

import {
  collection,
  doc,
  onSnapshot,
  query,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { getDb } from "./firebase";
import type { SessionClaims } from "./auth-context";

export const PIPELINE_STAGES = [
  "New",
  "Qualified",
  "Meeting Scheduled",
  "Negotiation",
  "Closed",
] as const;

export type PipelineStage = (typeof PIPELINE_STAGES)[number];

/** Column display labels (stored value → board header). */
export const STAGE_LABELS: Record<PipelineStage, string> = {
  New: "New Lead",
  Qualified: "Qualified",
  "Meeting Scheduled": "Meeting Scheduled",
  Negotiation: "Negotiation",
  Closed: "Closed Won",
};

export type LeadClassification = "VIP" | "Hot" | "Warm" | "Cold";
export type LeadIntent = "Buy" | "Sell" | "Invest";

export interface Lead {
  lead_id: string;
  tenant_id: string;
  phone_number: string;
  is_active: boolean;
  assigned_agent_id: string | null;
  contact_info: {
    name: string | null;
    phone: string;
    city: string | null;
    email?: string | null;
  };
  intent: LeadIntent | null;
  budget: number | null;
  classification: LeadClassification | null;
  pipeline_status: PipelineStage;
  is_ai_paused: boolean;
  is_urgent: boolean;
  offered_property_ids?: string[];
  last_offer_amount?: number | null;
  last_offer_property_id?: string | null;
  last_offer_verdict?: string | null;
  deal_id?: string | null;
  closed_outcome?: string | null;
  created_at?: Timestamp;
  last_contact_at?: Timestamp;
}

/**
 * Live-subscribe to the leads this user is allowed to see.
 * Admins: the whole tenant. Agents: only their assigned leads.
 * New AI-captured leads stream in without a refresh (FTLD 4.3.3).
 */
export function subscribeToLeads(
  claims: SessionClaims,
  userId: string,
  onLeads: (leads: Lead[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const constraints = [where("tenant_id", "==", claims.tenantId)];
  if (claims.role === "Agent") {
    constraints.push(where("assigned_agent_id", "==", userId));
  }

  const leadsQuery = query(collection(getDb(), "leads"), ...constraints);

  return onSnapshot(
    leadsQuery,
    (snapshot) => {
      const leads = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<Lead, "lead_id">),
        lead_id: d.id,
      }));
      // Sorted client-side (equality-only query needs no composite index).
      leads.sort(
        (a, b) =>
          (b.last_contact_at?.toMillis() ?? 0) - (a.last_contact_at?.toMillis() ?? 0)
      );
      onLeads(leads as Lead[]);
    },
    onError
  );
}

/**
 * Kanban drag-and-drop persistence (FTLD 4.3.2). Firestore latency
 * compensation reflects the change in the local snapshot instantly.
 */
export async function updateLeadStage(
  leadId: string,
  stage: PipelineStage
): Promise<void> {
  await updateDoc(doc(getDb(), "leads", leadId), { pipeline_status: stage });
}

/** Live subscription to one lead document (details panel, Ticket 6). */
export function subscribeToLead(
  leadId: string,
  onLead: (lead: Lead | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(getDb(), "leads", leadId),
    (snapshot) => {
      if (!snapshot.exists()) {
        onLead(null);
        return;
      }
      onLead({
        ...(snapshot.data() as Omit<Lead, "lead_id">),
        lead_id: snapshot.id,
      } as Lead);
    },
    onError
  );
}

/**
 * Human handoff toggle (FTLD 6.3.2). Setting is_ai_paused to true
 * makes the webhook gateway skip AI replies for this lead.
 */
export async function setAiPaused(leadId: string, paused: boolean): Promise<void> {
  await updateDoc(doc(getDb(), "leads", leadId), { is_ai_paused: paused });
}
