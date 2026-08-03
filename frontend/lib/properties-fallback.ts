/**
 * Graceful fallback listings when Firestore is empty or unreachable.
 * Keeps the Property Catalog and cinematic detail view usable during
 * initial setup before the first real documents are seeded.
 */

import type { Property } from "@/lib/properties";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1613490493576-7fde63acd811?w=1600&q=85";

export const MOCK_FALLBACK_PROPERTIES: Property[] = [
  {
    property_id: "demo-obsidian-penthouse",
    tenant_id: "demo",
    title: "The Obsidian Penthouse",
    price: 150_000_000,
    location: "DHA Phase 6, Lahore",
    type: "Apartment",
    status: "Available",
    size: "4,800 sq ft",
    imageUrl: FALLBACK_IMAGE,
  },
  {
    property_id: "demo-emerald-villa",
    tenant_id: "demo",
    title: "Emerald Courtyard Villa",
    price: 85_000_000,
    location: "Bahria Town, Islamabad",
    type: "Villa",
    status: "Available",
    size: "1 Kanal",
    imageUrl:
      "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1600&q=85",
  },
  {
    property_id: "demo-marina-house",
    tenant_id: "demo",
    title: "Marina Edge House",
    price: 42_000_000,
    location: "Clifton Block 5, Karachi",
    type: "House",
    status: "Available",
    size: "400 sq yd",
    imageUrl:
      "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=1600&q=85",
  },
];

export function mergePropertiesWithFallback(
  firestoreProperties: Property[],
  tenantId: string
): Property[] {
  if (firestoreProperties.length > 0) {
    return firestoreProperties;
  }
  return MOCK_FALLBACK_PROPERTIES.map((property) => ({
    ...property,
    tenant_id: tenantId,
  }));
}

export function getFallbackPropertyById(
  propertyId: string,
  tenantId: string
): Property | null {
  const match = MOCK_FALLBACK_PROPERTIES.find((p) => p.property_id === propertyId);
  if (!match) return null;
  return { ...match, tenant_id: tenantId };
}

export function isUsingFallbackCatalog(properties: Property[], tenantId: string): boolean {
  if (properties.length === 0) return false;
  return properties.every(
    (p) =>
      p.tenant_id === tenantId &&
      MOCK_FALLBACK_PROPERTIES.some((mock) => mock.property_id === p.property_id)
  );
}
