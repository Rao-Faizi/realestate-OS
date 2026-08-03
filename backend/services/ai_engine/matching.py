"""RAG property matching (FTLD Ticket 5) — pure ranking logic.

Embedding generation and Firestore access are injected by the
engine; this module only builds embedding texts and ranks candidates
so the budget filter and top-3 behavior are fully unit-testable.
"""

import math

MAX_MATCHES = 3


def build_property_text(
    *, title: str, location: str, property_type: str, price: float, size: str | None = None
) -> str:
    """Canonical text serialization of a listing for embedding."""
    size_part = f" Size: {size}." if size else ""
    return f"{title}. {property_type} in {location}.{size_part} Priced at {price:,.0f}."


def build_query_text(lead: dict) -> str:
    """Serialize the lead's stated preferences into a retrieval query."""
    contact = lead.get("contact_info") or {}
    parts = ["Looking to buy a property."]
    if contact.get("city"):
        parts.append(f"Preferred location: {contact['city']}.")
    if lead.get("budget"):
        parts.append(f"Budget around {lead['budget']:,.0f}.")
    return " ".join(parts)


def cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return -1.0
    dot = sum(x * y for x, y in zip(a, b))
    norm_a = math.sqrt(sum(x * x for x in a))
    norm_b = math.sqrt(sum(y * y for y in b))
    if norm_a == 0 or norm_b == 0:
        return -1.0
    return dot / (norm_a * norm_b)


def rank_matches(
    candidates: list[dict],
    *,
    query_embedding: list[float] | None,
    budget: float | None,
    budget_headroom: float = 1.1,
    limit: int = MAX_MATCHES,
) -> list[dict]:
    """Top matches for the lead (FTLD 5.3.2).

    - Listings priced above budget * headroom are excluded when the
      customer has stated a budget.
    - Remaining candidates rank by embedding similarity; those
      without an embedding fall back to lowest priority.
    - At most `limit` (3) results are returned. Candidates are
      expected to be pre-filtered to non-Sold listings (5.3.3).
    """
    affordable = [
        c
        for c in candidates
        if budget is None
        or not isinstance(c.get("price"), (int, float))
        or c["price"] <= budget * budget_headroom
    ]

    def score(candidate: dict) -> float:
        if query_embedding and candidate.get("embedding"):
            return cosine_similarity(query_embedding, candidate["embedding"])
        return -1.0

    ranked = sorted(affordable, key=score, reverse=True)
    return ranked[:limit]


def format_property_menu(matches: list[dict], currency: str) -> str:
    """Numbered listing menu relayed over WhatsApp (FTLD 5.3.2:
    title, price, and unique property ID)."""
    lines = []
    for i, m in enumerate(matches, start=1):
        price = m.get("price")
        price_label = f"{currency} {price:,.0f}" if isinstance(price, (int, float)) else "Price on request"
        lines.append(
            f"{i}. {m.get('title')} — {m.get('type')} in {m.get('location')} — "
            f"{price_label} (Ref: {m.get('property_id')})"
        )
    return "\n".join(lines)
