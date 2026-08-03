import type { LeadGridRow, LeadGridStatus } from "@/lib/leads-grid-demo";
import type { Lead } from "@/lib/leads";

export type LeadSentiment = "hot" | "warm" | "cold";

export interface LeadChatMessage {
  id: string;
  direction: "incoming" | "outgoing";
  text: string;
  time: string;
}

export interface LeadDrawerData {
  id: string;
  name: string;
  phone: string;
  email?: string;
  sentiment: LeadSentiment;
  aiSummary: string;
  messages: LeadChatMessage[];
  smartReplies: string[];
  draftMessage?: string;
}

const DEFAULT_MESSAGES: LeadChatMessage[] = [
  {
    id: "m1",
    direction: "incoming",
    text: "Hi! I saw your TikTok reel about the DHA villa. Is it still available?",
    time: "10:14 AM",
  },
  {
    id: "m2",
    direction: "outgoing",
    text: "Hello! Yes, the Phase 6 villa is available. Would you like a virtual tour today?",
    time: "10:16 AM",
  },
  {
    id: "m3",
    direction: "incoming",
    text: "Is the price negotiable? Can we visit today?",
    time: "10:22 AM",
  },
  {
    id: "m4",
    direction: "outgoing",
    text: "Absolutely — owner is open to serious offers. I can slot you in at 4 PM for an on-site visit.",
    time: "10:24 AM",
  },
];

const DEFAULT_SMART_REPLIES = [
  "✨ Offer 5% cash discount",
  "📅 Confirm tour for 4 PM today",
  "📍 Share Google Maps pin",
  "🏠 Send 3 similar listings",
];

const AI_SUMMARIES: Record<LeadSentiment, string> = {
  hot: "Looking for 3-Bed luxury apartments in DHA, preferred contact via WhatsApp.",
  warm: "Exploring 2–3 bed options in Gulberg; comparing prices and installment plans.",
  cold: "Early-stage inquiry on rental listings; low urgency, nurture via drip.",
};

function sentimentFromGridStatus(status: LeadGridStatus): LeadSentiment {
  if (status === "Hot") return "hot";
  if (status === "Warm") return "warm";
  return "cold";
}

function sentimentFromLead(lead: Lead): LeadSentiment {
  if (lead.classification === "Hot" || lead.classification === "VIP" || lead.is_urgent) {
    return "hot";
  }
  if (lead.classification === "Warm") return "warm";
  return "cold";
}

function demoPhone(id: string): string {
  const digits = id.replace(/\D/g, "").padStart(7, "0").slice(-7);
  return `+92 300 ${digits.slice(0, 3)} ${digits.slice(3)}`;
}

export function buildIceBreakerMessage(name: string): string {
  const firstName = name.split(/\s+/)[0] ?? name;
  return `Hey ${firstName}, just checking in to see if you had any questions regarding the luxury listings we discussed last week?`;
}

export interface LeadDrawerOptions {
  iceBreaker?: boolean;
}

export function leadDrawerFromGridRow(
  row: LeadGridRow,
  options?: LeadDrawerOptions
): LeadDrawerData {
  const sentiment = sentimentFromGridStatus(row.status);
  const iceBreaker = options?.iceBreaker ?? false;

  return {
    id: row.id,
    name: row.name,
    phone: demoPhone(row.id),
    email: row.email,
    sentiment,
    aiSummary: iceBreaker
      ? `AI Alert: No interaction in ${row.daysInactive} days — ice-breaker drafted and ready to send.`
      : AI_SUMMARIES[sentiment],
    messages: DEFAULT_MESSAGES,
    smartReplies: iceBreaker
      ? ["📤 Send ice-breaker now", "🏠 Share 3 similar listings", "📅 Offer flexible tour slots"]
      : DEFAULT_SMART_REPLIES,
    draftMessage: iceBreaker ? buildIceBreakerMessage(row.name) : undefined,
  };
}

export function leadDrawerFromPipelineLead(lead: Lead): LeadDrawerData {
  const sentiment = sentimentFromLead(lead);
  const name = lead.contact_info?.name || "Unknown lead";
  const phone = lead.contact_info?.phone || lead.phone_number;

  let aiSummary = AI_SUMMARIES[sentiment];
  if (lead.contact_info?.city) {
    aiSummary = `Interested in ${lead.intent?.toLowerCase() ?? "property"} options in ${lead.contact_info.city}; prefers WhatsApp.`;
  }

  return {
    id: lead.lead_id,
    name,
    phone,
    email: lead.contact_info?.email ?? undefined,
    sentiment,
    aiSummary,
    messages: DEFAULT_MESSAGES,
    smartReplies: DEFAULT_SMART_REPLIES,
  };
}

export function leadInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
