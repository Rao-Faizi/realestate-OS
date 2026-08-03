/**
 * Agent notification inbox (FTLD Ticket 10.3.3).
 * Serious-offer alerts are written by the backend and stream here
 * in real-time — optional SMTP email is configured per instance.
 */

import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  where,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { getDb } from "./firebase";

export interface AgentNotification {
  notification_id: string;
  tenant_id: string;
  recipient_id: string;
  type: string;
  title: string;
  body: string;
  lead_id: string;
  property_id: string;
  offer_amount: number;
  is_read: boolean;
  created_at?: Timestamp;
}

export function subscribeToNotifications(
  tenantId: string,
  userId: string,
  onNotifications: (items: AgentNotification[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const q = query(
    collection(getDb(), "notifications"),
    where("tenant_id", "==", tenantId),
    where("recipient_id", "==", userId),
    orderBy("created_at", "desc")
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onNotifications(
        snapshot.docs.map((d) => ({
          ...(d.data() as Omit<AgentNotification, "notification_id">),
          notification_id: d.id,
        })) as AgentNotification[]
      );
    },
    onError
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  await updateDoc(doc(getDb(), "notifications", notificationId), { is_read: true });
}
