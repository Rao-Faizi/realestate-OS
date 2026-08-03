/**
 * Properties data layer (FTLD Ticket 5). The browser reads the
 * PUBLIC listing catalog in real-time; it never sees the private
 * subcollection holding minimum_acceptable_price and the embedding
 * (denied by Firestore rules). Catalog reads are client-side; new listings
 * may be published via the CRM modal (addDoc) or backend CRM API.
 */

import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  type Timestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { getDb } from "./firebase";
import {
  getFallbackPropertyById,
  mergePropertiesWithFallback,
} from "./properties-fallback";

export const PROPERTY_TYPES = [
  "Apartment",
  "House",
  "Villa",
  "Townhouse",
  "Plot",
  "Commercial",
] as const;

export type PropertyType = (typeof PROPERTY_TYPES)[number];
export type PropertyStatus = "Available" | "Sold";

export interface PropertySpecsRecord {
  bedrooms: number;
  bathrooms: number;
  area: number;
  parking: number;
}

export interface Property {
  property_id: string;
  tenant_id: string;
  title: string;
  price: number;
  price_label?: string | null;
  location: string;
  type: PropertyType;
  status: PropertyStatus;
  size?: string | null;
  imageUrl?: string | null;
  description?: string | null;
  specs?: PropertySpecsRecord | null;
  gallery?: string[] | null;
  created_at?: Timestamp;
}

function mapPropertyDoc(id: string, data: Record<string, unknown>): Property {
  return {
    ...(data as Omit<Property, "property_id">),
    property_id: id,
  };
}

function sortProperties(properties: Property[]): Property[] {
  return [...properties].sort(
    (a, b) => (b.created_at?.toMillis?.() ?? 0) - (a.created_at?.toMillis?.() ?? 0)
  );
}

function tenantPropertiesQuery(tenantId: string) {
  return query(collection(getDb(), "properties"), where("tenant_id", "==", tenantId));
}

/** One-shot catalog fetch via getDocs — used for initial load. */
export async function fetchPropertyCatalog(tenantId: string): Promise<Property[]> {
  try {
    const snapshot = await getDocs(tenantPropertiesQuery(tenantId));
    const properties = snapshot.docs.map((d) => mapPropertyDoc(d.id, d.data()));
    return mergePropertiesWithFallback(sortProperties(properties), tenantId);
  } catch {
    return mergePropertiesWithFallback([], tenantId);
  }
}

/** Live tenant listing catalog, newest first. Falls back to mock data when empty. */
export function subscribeToProperties(
  tenantId: string,
  onProperties: (properties: Property[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    tenantPropertiesQuery(tenantId),
    (snapshot) => {
      const properties = snapshot.docs.map((d) => mapPropertyDoc(d.id, d.data()));
      onProperties(mergePropertiesWithFallback(sortProperties(properties), tenantId));
    },
    () => {
      onProperties(mergePropertiesWithFallback([], tenantId));
    }
  );
}

/** Live single listing by document id. Falls back to mock data when missing. */
export function subscribeToProperty(
  propertyId: string,
  tenantId: string,
  onProperty: (property: Property | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(getDb(), "properties", propertyId),
    (snapshot) => {
      if (snapshot.exists()) {
        onProperty(mapPropertyDoc(snapshot.id, snapshot.data()));
        return;
      }
      onProperty(getFallbackPropertyById(propertyId, tenantId));
    },
    (error) => {
      const fallback = getFallbackPropertyById(propertyId, tenantId);
      if (fallback) {
        onProperty(fallback);
        return;
      }
      onError(error);
    }
  );
}

export interface PropertyListingFormInput {
  title: string;
  priceLabel: string;
  location: string;
  description: string;
  bedrooms: number;
  bathrooms: number;
  areaSize: number;
  parking: number;
  coverImageUrl: string;
  galleryUrls: string[];
  type?: PropertyType;
}

/** Parses human-readable PKR labels such as "PKR 15 Crore" into numeric price. */
export function parsePkrPriceLabel(input: string): number | null {
  const normalized = input.trim().toLowerCase().replace(/,/g, "");
  if (!normalized) return null;

  const match = normalized.match(
    /([\d.]+)\s*(crore|cr|million|m|lakh|lac|l|k|thousand)?/
  );
  if (!match) return null;

  const amount = Number.parseFloat(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const unit = match[2] ?? "";
  if (unit.startsWith("crore") || unit === "cr") return Math.round(amount * 10_000_000);
  if (unit.startsWith("million") || unit === "m") return Math.round(amount * 1_000_000);
  if (unit.startsWith("lakh") || unit === "lac" || unit === "l") {
    return Math.round(amount * 100_000);
  }
  if (unit === "k" || unit.startsWith("thousand")) return Math.round(amount * 1_000);

  return amount >= 1_000_000 ? Math.round(amount) : Math.round(amount * 10_000_000);
}

/** Publish a new listing directly to Firestore (Admin CRM modal flow). */
export async function publishPropertyListing(
  tenantId: string,
  input: PropertyListingFormInput
): Promise<string> {
  const price = parsePkrPriceLabel(input.priceLabel);
  if (!price) {
    throw new Error("Enter a valid price label such as PKR 15 Crore.");
  }

  const gallery = input.galleryUrls.map((url) => url.trim()).filter(Boolean);
  const cover = input.coverImageUrl.trim() || gallery[0] || null;

  const docRef = await addDoc(collection(getDb(), "properties"), {
    tenant_id: tenantId,
    title: input.title.trim(),
    price,
    price_label: input.priceLabel.trim(),
    location: input.location.trim(),
    description: input.description.trim(),
    type: input.type ?? "Villa",
    status: "Available" as PropertyStatus,
    size: `${input.areaSize.toLocaleString()} sq ft`,
    imageUrl: cover,
    gallery: gallery.length > 0 ? gallery : cover ? [cover] : [],
    specs: {
      bedrooms: input.bedrooms,
      bathrooms: input.bathrooms,
      area: input.areaSize,
      parking: input.parking,
    },
    created_at: serverTimestamp(),
  });

  return docRef.id;
}
