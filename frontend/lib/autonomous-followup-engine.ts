import { DEMO_LEAD_ROWS, isGhostLead, type LeadGridRow } from "@/lib/leads-grid-demo";
import { buildIceBreakerMessage } from "@/lib/lead-drawer-demo";

export const GHOST_LEAD_THRESHOLD = 5;
export const ENGINE_SCAN_INTERVAL_MS = 45_000;
export const DISPATCH_STAGGER_MS = 900;

export type AutomationLogKind = "scan" | "alert" | "dispatch" | "system";

export interface AutomationLogEntry {
  id: string;
  timestamp: string;
  message: string;
  kind: AutomationLogKind;
}

export interface AutoContactRecord {
  leadId: string;
  leadName: string;
  daysInactive: number;
  dispatchedAt: string;
  message: string;
  deliveryStatus: "Delivered" | "Pending" | "Failed";
}

export function formatAutomationTimestamp(date = new Date()): string {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function scanGhostLeads(leads: LeadGridRow[] = DEMO_LEAD_ROWS): LeadGridRow[] {
  return leads.filter(isGhostLead);
}

export function createAutomationLog(
  message: string,
  kind: AutomationLogKind,
  at = new Date()
): AutomationLogEntry {
  return {
    id: `log-${at.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: formatAutomationTimestamp(at),
    message,
    kind,
  };
}

export function buildAutoContactRecord(lead: LeadGridRow, at = new Date()): AutoContactRecord {
  return {
    leadId: lead.id,
    leadName: lead.name,
    daysInactive: lead.daysInactive,
    dispatchedAt: at.toISOString(),
    message: buildIceBreakerMessage(lead.name),
    deliveryStatus: "Delivered",
  };
}

export function buildSweepLogsForLead(
  lead: LeadGridRow,
  baseTime: Date
): AutomationLogEntry[] {
  const alertTime = new Date(baseTime.getTime() + 200);
  const dispatchTime = new Date(baseTime.getTime() + DISPATCH_STAGGER_MS);

  return [
    createAutomationLog(
      `🔥 Alert: ${lead.name} inactive for ${lead.daysInactive} days.`,
      "alert",
      alertTime
    ),
    createAutomationLog(
      `🚀 WhatsApp API dispatched ice-breaker to ${lead.name}. Status: Delivered.`,
      "dispatch",
      dispatchTime
    ),
  ];
}

export function buildInitialScanLog(at = new Date()): AutomationLogEntry {
  return createAutomationLog("🤖 Scanning Firestore for ghost leads...", "scan", at);
}

export function buildAutoPilotEngagedLog(at = new Date()): AutomationLogEntry {
  return createAutomationLog("✅ AI Auto-Pilot Mode engaged. Daemon listening.", "system", at);
}

export function buildAutoPilotDisengagedLog(at = new Date()): AutomationLogEntry {
  return createAutomationLog("⏸ AI Auto-Pilot Mode paused. Manual follow-up required.", "system", at);
}

export function buildBootstrapHistory(): {
  logs: AutomationLogEntry[];
  records: Record<string, AutoContactRecord>;
} {
  const ghostLeads = scanGhostLeads();
  const baseTime = new Date();
  baseTime.setMinutes(baseTime.getMinutes() - 3);

  const logs: AutomationLogEntry[] = [buildInitialScanLog(baseTime)];
  const records: Record<string, AutoContactRecord> = {};

  ghostLeads.forEach((lead, index) => {
    const leadBase = new Date(baseTime.getTime() + (index + 1) * DISPATCH_STAGGER_MS * 2);
    logs.push(...buildSweepLogsForLead(lead, leadBase));
    records[lead.id] = buildAutoContactRecord(lead, new Date(leadBase.getTime() + DISPATCH_STAGGER_MS));
  });

  return { logs, records };
}

export interface SweepResult {
  logs: AutomationLogEntry[];
  records: AutoContactRecord[];
}

/** Simulates one autonomous sweep pass over ghost leads not yet contacted. */
export function simulateAutonomousSweep(
  ghostLeads: LeadGridRow[],
  alreadyContacted: Set<string>
): SweepResult {
  const pending = ghostLeads.filter((lead) => !alreadyContacted.has(lead.id));
  if (pending.length === 0) {
    return { logs: [], records: [] };
  }

  const baseTime = new Date();
  const logs: AutomationLogEntry[] = [buildInitialScanLog(baseTime)];
  const records: AutoContactRecord[] = [];

  pending.forEach((lead, index) => {
    const leadBase = new Date(baseTime.getTime() + (index + 1) * DISPATCH_STAGGER_MS);
    logs.push(...buildSweepLogsForLead(lead, leadBase));
    records.push(buildAutoContactRecord(lead, new Date(leadBase.getTime() + DISPATCH_STAGGER_MS)));
  });

  return { logs, records };
}

export function formatDispatchedAt(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
