/**
 * Live chat transcript access for the handoff inbox (FTLD Ticket 6).
 * Transcript entries are read-only from the browser; writing goes
 * through the backend agent-send endpoint (which owns the Meta API).
 */

import {
  collection,
  onSnapshot,
  orderBy,
  query,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { getDb } from "./firebase";

export type MessageSender = "customer" | "ai" | "agent" | "system";

export interface ChatMessage {
  message_id: string;
  tenant_id: string;
  direction: "inbound" | "outbound";
  sender: MessageSender;
  type: string;
  body: string | null;
  wa_message_id?: string | null;
  timestamp?: Timestamp;
}

/** Real-time transcript stream, oldest first (FTLD 6.3.1). */
export function subscribeToMessages(
  leadId: string,
  onMessages: (messages: ChatMessage[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const messagesQuery = query(
    collection(getDb(), "leads", leadId, "messages"),
    orderBy("timestamp", "asc")
  );
  return onSnapshot(
    messagesQuery,
    (snapshot) => {
      onMessages(
        snapshot.docs.map((d) => ({
          ...(d.data() as Omit<ChatMessage, "message_id">),
          message_id: d.id,
        })) as ChatMessage[]
      );
    },
    onError
  );
}
