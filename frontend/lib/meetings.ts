/**
 * Meetings data layer for the PWA Calendar View (FTLD Ticket 7).
 * AI scheduling books via the backend; agents/admins can also create
 * manual bookings from Smart Scheduling. The browser reads in real-time
 * (7.3.4) and may cancel/complete.
 */

import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { getDb } from "./firebase";
import type { SessionClaims } from "./auth-context";

export type MeetingStatus = "Booked" | "Completed" | "Cancelled";
export type MeetingType = "Online" | "Physical";
export type MeetingSource = "ai" | "manual";

export interface Meeting {
  meeting_id: string;
  tenant_id: string;
  lead_id: string;
  lead_name: string | null;
  assigned_agent_id: string | null;
  scheduled_at: Timestamp;
  type: MeetingType;
  status: MeetingStatus;
  /** Optional display title for manual / enriched bookings. */
  title?: string | null;
  /** Meeting length in minutes (defaults to tenant slot length when absent). */
  duration_minutes?: number | null;
  lead_email?: string | null;
  source?: MeetingSource | null;
}

export interface CreateMeetingInput {
  tenantId: string;
  userId: string;
  leadId: string;
  leadName: string;
  leadEmail?: string | null;
  assignedAgentId?: string | null;
  scheduledAt: Date;
  type: MeetingType;
  title: string;
  durationMinutes: number;
}

/** Deterministic slot id — mirrors backend `book_meeting` double-book guard. */
export function meetingSlotDocId(tenantId: string, scheduledAt: Date): string {
  const y = scheduledAt.getUTCFullYear();
  const m = String(scheduledAt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(scheduledAt.getUTCDate()).padStart(2, "0");
  const hh = String(scheduledAt.getUTCHours()).padStart(2, "0");
  const mm = String(scheduledAt.getUTCMinutes()).padStart(2, "0");
  return `${tenantId}__${y}${m}${d}T${hh}${mm}`;
}

/**
 * Live meetings stream for a date window. Admins see the tenant-wide
 * calendar; Agents only meetings for their assigned leads (mirrors
 * the Firestore rules exactly).
 */
export function subscribeToMeetings(
  claims: SessionClaims,
  userId: string,
  windowStart: Date,
  windowEnd: Date,
  onMeetings: (meetings: Meeting[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const constraints = [
    where("tenant_id", "==", claims.tenantId),
    ...(claims.role === "Agent" ? [where("assigned_agent_id", "==", userId)] : []),
    where("scheduled_at", ">=", windowStart),
    where("scheduled_at", "<", windowEnd),
    orderBy("scheduled_at", "asc"),
  ];
  return onSnapshot(
    query(collection(getDb(), "meetings"), ...constraints),
    (snapshot) => {
      onMeetings(
        snapshot.docs.map((d) => ({
          ...(d.data() as Omit<Meeting, "meeting_id">),
          meeting_id: d.id,
        })) as Meeting[]
      );
    },
    onError
  );
}

/**
 * Manual booking from Smart Scheduling.
 * Uses the same deterministic document id as the AI booker so two
 * concurrent bookings of the same slot cannot both succeed.
 */
export async function createMeeting(input: CreateMeetingInput): Promise<string> {
  const duration = Math.min(240, Math.max(15, Math.round(input.durationMinutes)));
  const scheduledAt = input.scheduledAt;
  const docId = meetingSlotDocId(input.tenantId, scheduledAt);
  const ref = doc(getDb(), "meetings", docId);

  const existing = await getDoc(ref);
  if (existing.exists() && existing.data()?.status !== "Cancelled") {
    throw new Error("That time slot is already booked. Pick another time.");
  }

  await setDoc(ref, {
    meeting_id: docId,
    tenant_id: input.tenantId,
    lead_id: input.leadId,
    lead_name: input.leadName.trim() || null,
    lead_email: input.leadEmail?.trim() || null,
    assigned_agent_id: input.assignedAgentId ?? input.userId,
    scheduled_at: Timestamp.fromDate(scheduledAt),
    type: input.type,
    status: "Booked" as MeetingStatus,
    title: input.title.trim() || null,
    duration_minutes: duration,
    source: "manual" as MeetingSource,
    created_by: input.userId,
    created_at: serverTimestamp(),
  });

  return docId;
}

/** Admin-only status change (Cancelled / Completed), per rules. */
export async function setMeetingStatus(
  meetingId: string,
  status: MeetingStatus
): Promise<void> {
  await updateDoc(doc(getDb(), "meetings", meetingId), { status });
}
