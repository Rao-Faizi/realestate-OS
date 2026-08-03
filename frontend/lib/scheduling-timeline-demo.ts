export type MeetingLinkType = "google-meet" | "whatsapp" | null;

export interface TimelineEvent {
  id: string;
  startTime: string;
  endTime: string;
  title: string;
  leadName: string;
  leadEmail: string;
  aiMatchScore: number | null;
  aiAutoScheduled: boolean;
  linkType: MeetingLinkType;
  linkLabel: string;
}

export const DEMO_TIMELINE_EVENTS: TimelineEvent[] = [
  {
    id: "evt-1",
    startTime: "9:00 AM",
    endTime: "9:45 AM",
    title: "Virtual Tour: 500sq Villa in DHA Phase 6",
    leadName: "Amir Hassan",
    leadEmail: "amir.hassan@email.com",
    aiMatchScore: 96,
    aiAutoScheduled: true,
    linkType: "google-meet",
    linkLabel: "Join Google Meet",
  },
  {
    id: "evt-2",
    startTime: "10:00 AM",
    endTime: "11:30 AM",
    title: "Luxury Penthouse Walkthrough — Bahria Town",
    leadName: "Sana Malik",
    leadEmail: "sana.m@investcorp.pk",
    aiMatchScore: 91,
    aiAutoScheduled: true,
    linkType: "google-meet",
    linkLabel: "Join Google Meet",
  },
  {
    id: "evt-3",
    startTime: "12:30 PM",
    endTime: "1:15 PM",
    title: "Offer Review & SPA Signing — Gulberg Heights",
    leadName: "Faisal Rahman",
    leadEmail: "f.rahman@outlook.com",
    aiMatchScore: 88,
    aiAutoScheduled: false,
    linkType: null,
    linkLabel: "",
  },
  {
    id: "evt-4",
    startTime: "2:00 PM",
    endTime: "3:00 PM",
    title: "On-Site Showing: Marina View Apartment",
    leadName: "Zara Khan",
    leadEmail: "zara.khan@gmail.com",
    aiMatchScore: 94,
    aiAutoScheduled: true,
    linkType: "whatsapp",
    linkLabel: "WhatsApp Call",
  },
  {
    id: "evt-5",
    startTime: "4:30 PM",
    endTime: "5:00 PM",
    title: "Client Consultation: Off-Plan Investment Portfolio",
    leadName: "Omar Siddiqui",
    leadEmail: "omar.s@wealthline.ae",
    aiMatchScore: 82,
    aiAutoScheduled: false,
    linkType: "google-meet",
    linkLabel: "Join Google Meet",
  },
];

export function formatScheduleDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(date);
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function leadInitials(name: string): string {
  return initials(name);
}
