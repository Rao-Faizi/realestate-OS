"use client";

import { useEffect, useRef, useState } from "react";
import { Paperclip, Send, X } from "lucide-react";
import { useLeadDrawer } from "@/lib/lead-drawer-context";
import {
  leadInitials,
  type LeadChatMessage,
  type LeadSentiment,
} from "@/lib/lead-drawer-demo";

function SentimentBadge({ sentiment }: { sentiment: LeadSentiment }) {
  if (sentiment === "hot") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[10px] font-semibold text-red-400 shadow-[0_0_12px_rgba(239,68,68,0.2)]">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" aria-hidden />
        🔥 Hot Lead / High Intent
      </span>
    );
  }

  if (sentiment === "warm") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/25 bg-orange-500/10 px-2.5 py-1 text-[10px] font-semibold text-orange-400">
        ⚡ Warm / Inquiring
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-blue-500/20 bg-blue-500/10 px-2.5 py-1 text-[10px] font-semibold text-blue-400">
      Cold / Nurture
    </span>
  );
}

function ChatBubble({ message }: { message: LeadChatMessage }) {
  if (message.direction === "incoming") {
    return (
      <div className="flex justify-start">
        <div className="max-w-[85%] rounded-2xl rounded-bl-md border border-slate-800 bg-slate-800/80 px-3.5 py-2.5 text-sm text-slate-200">
          <p>{message.text}</p>
          <p className="mt-1 text-[10px] text-slate-500">{message.time}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-2xl rounded-br-md border border-purple-500/20 bg-gradient-to-br from-purple-700/80 to-indigo-800/80 px-3.5 py-2.5 text-sm text-white shadow-[0_4px_16px_rgba(88,28,135,0.25)]">
        <p>{message.text}</p>
        <p className="mt-1 text-[10px] text-purple-200/70">{message.time}</p>
      </div>
    </div>
  );
}

export function LeadDrawer() {
  const { open, lead, closeDrawer } = useLeadDrawer();
  const [messages, setMessages] = useState<LeadChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [smartReplies, setSmartReplies] = useState<string[]>([]);
  const [visible, setVisible] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && lead) {
      setMessages(lead.messages);
      setSmartReplies(lead.smartReplies);
      setDraft(lead.draftMessage ?? "");
      requestAnimationFrame(() => setVisible(true));
    } else {
      setVisible(false);
    }
  }, [open, lead]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closeDrawer();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, closeDrawer]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  if (!lead) return null;

  const iceBreakerDraft = lead.draftMessage;

  function appendOutgoing(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `out-${Date.now()}`,
        direction: "outgoing",
        text: trimmed,
        time: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
      },
    ]);
    setDraft("");
  }

  function handleSend() {
    appendOutgoing(draft);
  }

  function handleSmartReply(reply: string) {
    if (reply.includes("Send ice-breaker now") && iceBreakerDraft) {
      appendOutgoing(iceBreakerDraft);
      setSmartReplies((prev) => prev.filter((r) => r !== reply));
      return;
    }
    appendOutgoing(reply.replace(/^[^\s]+\s/, ""));
    setSmartReplies((prev) => prev.filter((r) => r !== reply));
  }

  return (
    <div
      className={`fixed inset-0 z-50 ${open ? "pointer-events-auto" : "pointer-events-none"}`}
      aria-hidden={!open}
    >
      <button
        type="button"
        aria-label="Close lead drawer"
        onClick={closeDrawer}
        className={`absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity duration-300 ${
          visible ? "opacity-100" : "opacity-0"
        }`}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-drawer-title"
        className={`fixed top-0 right-0 flex h-screen w-full max-w-xl transform flex-col border-l border-white/10 bg-slate-950/80 shadow-[-10px_0_50px_rgba(0,0,0,0.8)] backdrop-blur-xl transition-transform duration-300 ease-in-out ${
          visible ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="border-b border-slate-800/80 px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-purple-500/20 bg-gradient-to-br from-slate-700 to-slate-800 text-sm font-bold text-slate-100">
                {leadInitials(lead.name)}
              </span>
              <div className="min-w-0">
                <h2 id="lead-drawer-title" className="truncate text-lg font-semibold text-white">
                  {lead.name}
                </h2>
                <p className="truncate text-sm text-slate-400">{lead.phone}</p>
                {lead.email && (
                  <p className="truncate text-xs text-slate-500">{lead.email}</p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Close"
              className="shrink-0 rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <SentimentBadge sentiment={lead.sentiment} />
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            <span className="font-medium text-purple-400/90">AI Summary:</span> {lead.aiSummary}
          </p>
        </div>

        <div className="mx-4 my-4 flex h-[55vh] min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-800/50 bg-slate-900/30">
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {messages.map((message) => (
              <ChatBubble key={message.id} message={message} />
            ))}
            <div ref={chatEndRef} />
          </div>
        </div>

        <div className="mt-auto border-t border-slate-800/80 px-4 pb-5 pt-3">
          {smartReplies.length > 0 && (
            <div className="mb-3">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                AI Smart Replies
              </p>
              <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {smartReplies.map((reply) => (
                  <button
                    key={reply}
                    type="button"
                    onClick={() => handleSmartReply(reply)}
                    className="shrink-0 cursor-pointer rounded-lg border border-purple-500/30 bg-purple-500/10 px-3 py-1.5 text-xs text-purple-300 transition hover:bg-purple-600/20"
                  >
                    {reply}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2">
            <button
              type="button"
              aria-label="Attach file"
              className="shrink-0 rounded-lg p-2 text-slate-500 transition hover:bg-slate-800 hover:text-slate-300"
            >
              <Paperclip className="h-4 w-4" />
            </button>
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Type a WhatsApp message…"
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-200 placeholder:text-slate-600 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSend}
              disabled={!draft.trim()}
              aria-label="Send message"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_0_16px_rgba(16,185,129,0.45)] transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
