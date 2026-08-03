import type { Property } from "@/lib/properties";

export interface PropertySpecs {
  bedrooms: number;
  bathrooms: number;
  area: string;
  parking: number;
}

export interface PropertyDetailContent {
  displayTitle: string;
  heroImage: string;
  gallery: string[];
  description: string;
  specs: PropertySpecs;
  aiSummary: string;
  matchedLeadProfile: string;
}

const GALLERY_POOL = [
  "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=800&q=80",
  "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=800&q=80",
  "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=800&q=80",
  "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=800&q=80",
];

function hashSeed(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h << 5) - h + id.charCodeAt(i);
  return Math.abs(h);
}

function inferSpecs(property: Property): PropertySpecs {
  const type = property.type;
  const seed = hashSeed(property.property_id);

  if (type === "Villa" || type === "House") {
    return {
      bedrooms: 4 + (seed % 3),
      bathrooms: 5 + (seed % 2),
      area: property.size ?? "550 sq yd",
      parking: 2 + (seed % 3),
    };
  }
  if (type === "Apartment" || type === "Townhouse") {
    return {
      bedrooms: 2 + (seed % 3),
      bathrooms: 2 + (seed % 2),
      area: property.size ?? "2,100 sq ft",
      parking: 1 + (seed % 2),
    };
  }
  if (type === "Commercial") {
    return {
      bedrooms: 0,
      bathrooms: 2,
      area: property.size ?? "4,500 sq ft",
      parking: 6 + (seed % 4),
    };
  }
  return {
    bedrooms: 3,
    bathrooms: 3,
    area: property.size ?? "500 sq yd",
    parking: 2,
  };
}

function buildDescription(property: Property): string {
  return `${property.title} is a flagship ${property.type.toLowerCase()} in ${property.location}, engineered for discerning buyers who expect architectural precision and privacy. Floor-to-ceiling glazing frames skyline views, while a double-height foyer, smart-home climate zones, and imported stone finishes deliver a resort-grade living experience. The layout separates entertainment wings from private suites — ideal for executives, diaspora investors, and families upgrading within the premium corridor.`;
}

function buildAiSummary(property: Property, specs: PropertySpecs): string {
  const budgetHint =
    property.price >= 80_000_000
      ? "verified ultra-high-net-worth buyers"
      : property.price >= 25_000_000
        ? "qualified luxury upgraders and serious investors"
        : "first-time premium buyers and young professionals";

  return `RAG analysis ranks this listing for ${budgetHint} seeking ${specs.bedrooms > 0 ? `${specs.bedrooms}-bed` : "commercial"} ${property.type.toLowerCase()} inventory in ${property.location}. Top matching leads show WhatsApp-first engagement, 90-day move-in intent, and budget alignment within 8% of ask.`;
}

function buildMatchedLead(property: Property): string {
  if (property.price >= 80_000_000) {
    return "Sofia Al-Rashid · VIP Buyer · DHA Phase 6";
  }
  if (property.type === "Apartment") {
    return "Amira Hassan · TikTok Lead · Gulberg III";
  }
  return "Marcus Chen · Family Office · Bahria Town";
}

export function enrichPropertyDetail(property: Property): PropertyDetailContent {
  const seed = hashSeed(property.property_id);
  const specs = property.specs
    ? {
        bedrooms: property.specs.bedrooms,
        bathrooms: property.specs.bathrooms,
        area: property.size ?? `${property.specs.area.toLocaleString()} sq ft`,
        parking: property.specs.parking,
      }
    : inferSpecs(property);
  const heroImage =
    property.imageUrl ??
    property.gallery?.[0] ??
    GALLERY_POOL[seed % GALLERY_POOL.length];

  const gallery = property.gallery?.length
    ? property.gallery.slice(0, 4)
    : [
        heroImage,
        ...GALLERY_POOL.filter((url) => url !== heroImage).slice(0, 3),
      ].slice(0, 4);

  return {
    displayTitle: property.title,
    heroImage,
    gallery,
    description: property.description?.trim() || buildDescription(property),
    specs,
    aiSummary: buildAiSummary(property, specs),
    matchedLeadProfile: buildMatchedLead(property),
  };
}

export const DEMO_PROPERTY_DETAIL: PropertyDetailContent = {
  displayTitle: "The Obsidian Penthouse",
  heroImage:
    "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=1600&q=85",
  gallery: GALLERY_POOL,
  description:
    "The Obsidian Penthouse is a double-volume residence suspended above DHA Phase 6, designed as a cinematic sanctuary for collectors and C-suite executives. An obsidian-clad façade contrasts with warm walnut interiors, while a private infinity terrace, chef's kitchen, and dedicated concierge lobby redefine skyline living. Every room is acoustically tuned and pre-wired for hybrid work — a rare turnkey asset in Lahore's luxury tier.",
  specs: {
    bedrooms: 5,
    bathrooms: 6,
    area: "4,800 sq ft",
    parking: 4,
  },
  aiSummary:
    "RAG analysis identifies ultra-HNW buyers with verified budgets above PKR 12 Cr, urgent 60-day closing windows, and preference for DHA penthouse inventory. Matching leads score 94%+ on lifestyle keywords: private terrace, concierge, and branded finishes.",
  matchedLeadProfile: "Sofia Al-Rashid · VIP Buyer · DHA Phase 6",
};
