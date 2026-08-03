"use client";

/**
 * Right panel of the handoff split view (FTLD Ticket 6): the live
 * WhatsApp transcript plus the manual agent composer. New messages
 * stream in via the Firestore subscription without a refresh (6.3.1).
 */

import { useEffect, useRef, useState, type FormEvent } from "react";
import { sendAgentMessage } from "@/lib/api";
import { subscribeToMessages, type ChatMessage } from "@/lib/messages";

const SENDER_LABELS: Record<string, string> = {
  customer: "Customer",
  ai: "AI Assistant",
  agent: "Agent",
  system: "System",
};

function formatTime(message: ChatMessage): string {
  const date = message.timestamp?.toDate();
  if (!date) return "";
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isCustomer = message.direction === "inbound";
  return (
    <div className={`flex ${isCustomer ? "justify-start" : "justify-end"}`}>
      <div
        className={`max-w-[80%] rounded-lg px-3 py-2 ${
          isCustomer
            ? "border border-[var(--border)] bg-[var(--background)]"
            : "bg-[var(--color-primary)] text-white"
        }`}
      >
        <p
          className={`text-[11px] font-semibold ${
            isCustomer ? "text-[var(--text-medium)]" : "text-white/80"
          }`}
        >
          {SENDER_LABELS[message.sender] ?? message.sender}
        </p>
        <p className="whitespace-pre-wrap break-words text-sm">
          {message.body ?? `[${message.type} message]`}
        </p>
        <p
          className={`mt-1 text-[10px] ${
            isCustomer ? "text-[var(--text-disabled)]" : "text-white/70"
          }`}
        >
          {formatTime(message)}
        </p>
      </div>
    </div>
  );
}

export function ChatPanel({ leadId }: { leadId: string }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = subscribeToMessages(
      leadId,
      (next) => {
        setMessages(next);
        setLoadError(null);
      },
      () => setLoadError("Could not load the conversation. Please try again.")
    );
    return unsubscribe;
  }, [leadId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    setSending(true);
    setSendError(null);
    try {
      await sendAgentMessage(leadId, text);
      // The Firestore subscription streams the stored message back in.
      setDraft("");
    } catch (error) {
      setSendError(
        error instanceof Error
          ? error.message
          : "Message delivery delayed. Retrying..."
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-lg border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {loadError ? (
          <p className="text-sm text-[var(--error-text)]">{loadError}</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-[var(--text-medium)]">
            No messages yet for this lead.
          </p>
        ) : (
          messages.map((message) => (
            <MessageBubble key={message.message_id} message={message} />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {sendError && (
        <div className="mx-4 mb-2 rounded-md bg-[var(--warning-bg)] px-3 py-2 text-sm text-[var(--warning-text)]">
          {sendError}
        </div>
      )}

      <form
        onSubmit={handleSend}
        className="flex items-end gap-2 border-t border-[var(--border)] p-3"
      >
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder="Type a message to the customer..."
          rows={2}
          className="min-h-11 flex-1 resize-none rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--text-high)] outline-none focus:border-[var(--color-primary)]"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="min-h-11 rounded-md bg-[var(--color-primary)] px-4 text-sm font-medium text-white transition-opacity disabled:opacity-50"
        >
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </section>
  );
}
