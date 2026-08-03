/** Demo rows for the Lead Intelligence grid UI preview. */

export type LeadGridStatus = "Hot" | "Warm" | "Cold";
export type LeadGridSource = "TikTok" | "Website" | "Manual";

export interface LeadGridRow {
  id: string;
  name: string;
  email: string;
  source: LeadGridSource;
  status: LeadGridStatus;
  aiScore: number;
  dealHealthScore: number;
  dealHealthInsight: string;
  lastActive: string;
  daysInactive: number;
}

export function isGhostLead(row: LeadGridRow): boolean {
  return row.daysInactive >= 5;
}

export const DEMO_LEAD_ROWS: LeadGridRow[] = [
  {
    id: "ld-001",
    name: "Amira Hassan",
    email: "amira.hassan@email.com",
    source: "TikTok",
    status: "Hot",
    aiScore: 98,
    dealHealthScore: 91,
    dealHealthInsight:
      "High intent detected based on recent active chat, but financing options need confirmation.",
    lastActive: "12m ago",
    daysInactive: 1,
  },
  {
    id: "ld-002",
    name: "James Whitfield",
    email: "j.whitfield@corp.io",
    source: "Website",
    status: "Warm",
    aiScore: 84,
    dealHealthScore: 72,
    dealHealthInsight:
      "Steady engagement on WhatsApp; buyer comparing two listings — follow up with side-by-side tour slots.",
    lastActive: "1h ago",
    daysInactive: 2,
  },
  {
    id: "ld-003",
    name: "Sofia Al-Rashid",
    email: "sofia.r@luxehomes.ae",
    source: "Manual",
    status: "Hot",
    aiScore: 96,
    dealHealthScore: 88,
    dealHealthInsight:
      "Budget verified and tour-ready — strong close probability within 14 days.",
    lastActive: "28m ago",
    daysInactive: 1,
  },
  {
    id: "ld-004",
    name: "Daniel Okonkwo",
    email: "d.okonkwo@gmail.com",
    source: "Website",
    status: "Cold",
    aiScore: 62,
    dealHealthScore: 41,
    dealHealthInsight:
      "Low response velocity over 72h; recommend nurture drip before pushing on-site visit.",
    lastActive: "3d ago",
    daysInactive: 6,
  },
  {
    id: "ld-005",
    name: "Elena Petrova",
    email: "elena.p@invest.ru",
    source: "TikTok",
    status: "Warm",
    aiScore: 91,
    dealHealthScore: 76,
    dealHealthInsight:
      "Warm lead with partial budget disclosure — send installment breakdown to unlock next stage.",
    lastActive: "4h ago",
    daysInactive: 3,
  },
  {
    id: "ld-006",
    name: "Marcus Chen",
    email: "marcus.chen@familyoffice.sg",
    source: "Manual",
    status: "Hot",
    aiScore: 99,
    dealHealthScore: 94,
    dealHealthInsight:
      "VIP signals across WhatsApp; owner match score exceeds 90% for current listing.",
    lastActive: "Just now",
    daysInactive: 1,
  },
  {
    id: "ld-007",
    name: "Fatima Noor",
    email: "fatima.noor@outlook.com",
    source: "Website",
    status: "Warm",
    aiScore: 88,
    dealHealthScore: 68,
    dealHealthInsight:
      "Meeting scheduled but no offer yet; AI recommends property recap before the showing.",
    lastActive: "6h ago",
    daysInactive: 4,
  },
  {
    id: "ld-008",
    name: "Oliver Grant",
    email: "ogrants@realestate.co.uk",
    source: "TikTok",
    status: "Cold",
    aiScore: 54,
    dealHealthScore: 33,
    dealHealthInsight:
      "Financing uncertainty flagged in chat — escalate to mortgage partner before tour.",
    lastActive: "5d ago",
    daysInactive: 8,
  },
  {
    id: "ld-009",
    name: "Priya Mehta",
    email: "priya.mehta@startup.in",
    source: "Website",
    status: "Hot",
    aiScore: 93,
    dealHealthScore: 85,
    dealHealthInsight:
      "High intent detected based on recent active chat, but financing options need confirmation.",
    lastActive: "45m ago",
    daysInactive: 2,
  },
  {
    id: "ld-010",
    name: "Lucas Fernandez",
    email: "lucas.f@property.es",
    source: "Manual",
    status: "Warm",
    aiScore: 79,
    dealHealthScore: 58,
    dealHealthInsight:
      "Cold classification with stale contact; re-engage via TikTok listing they saved.",
    lastActive: "2d ago",
    daysInactive: 5,
  },
];
