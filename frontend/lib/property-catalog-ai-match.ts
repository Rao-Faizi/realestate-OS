import type { Property } from "@/lib/properties";

function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) h = (h << 5) - h + input.charCodeAt(i);
  return Math.abs(h);
}

/** Simulates vector RAG scoring for catalog listings against a natural-language query. */
export function computeCatalogMatchScores(
  properties: Property[],
  query: string
): Record<string, number> {
  const q = query.trim().toLowerCase();
  if (!q) return {};

  const scores: Record<string, number> = {};

  for (const property of properties) {
    let score = 58 + (hashSeed(`${property.property_id}:${q}`) % 18);
    const location = property.location.toLowerCase();
    const title = property.title.toLowerCase();
    const type = property.type.toLowerCase();

    if (q.includes("dha") && location.includes("dha")) score += 22;
    if (q.includes("villa") && (type === "villa" || type === "house")) score += 18;
    if (q.includes("luxury") && property.price >= 50_000_000) score += 14;
    if (q.includes("gulberg") && location.includes("gulberg")) score += 24;
    if (q.includes("bahria") && location.includes("bahria")) score += 24;
    if (q.includes("clifton") && location.includes("clifton")) score += 20;
    if (q.includes("emaar") && location.includes("emaar")) score += 20;
    if (q.includes("penthouse") && (title.includes("penthouse") || type === "apartment")) {
      score += 16;
    }
    if (q.includes("invest") && property.price >= 40_000_000) score += 12;
    if (q.includes("tiktok") && property.price <= 35_000_000) score += 10;
    if (
      (q.includes("12") || q.includes("crore")) &&
      property.price >= 80_000_000 &&
      property.price <= 150_000_000
    ) {
      score += 15;
    }
    if (
      (q.includes("2.5") || q.includes("under")) &&
      property.price <= 25_000_000
    ) {
      score += 18;
    }
    if (q.includes("3-bed") || q.includes("3 bed")) {
      if (type === "apartment" || type === "townhouse") score += 12;
    }
    if (property.status === "Available") score += 4;

    scores[property.property_id] = Math.min(99, Math.max(55, score));
  }

  return scores;
}

export function sortPropertiesByMatchScore(
  properties: Property[],
  scores: Record<string, number>
): Property[] {
  return [...properties].sort(
    (a, b) => (scores[b.property_id] ?? 0) - (scores[a.property_id] ?? 0)
  );
}
