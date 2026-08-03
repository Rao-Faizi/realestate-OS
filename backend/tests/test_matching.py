"""Property matching tests — FTLD 5.3.2 ranking and budget behavior."""

import pytest

from services.ai_engine.matching import (
    build_property_text,
    build_query_text,
    cosine_similarity,
    format_property_menu,
    rank_matches,
)


def make_candidate(pid: str, price: float, embedding: list[float] | None) -> dict:
    return {
        "property_id": pid,
        "title": f"Listing {pid}",
        "price": price,
        "location": "Austin",
        "type": "House",
        "embedding": embedding,
    }


# --- Cosine similarity ---------------------------------------------------


def test_cosine_identical_vectors():
    assert cosine_similarity([1, 0, 1], [1, 0, 1]) == pytest.approx(1.0)


def test_cosine_orthogonal_vectors():
    assert cosine_similarity([1, 0], [0, 1]) == 0.0


def test_cosine_invalid_inputs():
    assert cosine_similarity([], [1, 2]) == -1.0
    assert cosine_similarity([1, 2], [1, 2, 3]) == -1.0
    assert cosine_similarity([0, 0], [1, 2]) == -1.0


# --- Ranking -------------------------------------------------------------


def test_ranks_by_similarity():
    query = [1.0, 0.0]
    candidates = [
        make_candidate("far", 100_000, [0.0, 1.0]),
        make_candidate("near", 100_000, [0.9, 0.1]),
        make_candidate("mid", 100_000, [0.5, 0.5]),
    ]
    ranked = rank_matches(candidates, query_embedding=query, budget=None)
    assert [c["property_id"] for c in ranked] == ["near", "mid", "far"]


def test_budget_filter_excludes_expensive_listings():
    query = [1.0, 0.0]
    candidates = [
        make_candidate("affordable", 500_000, [1.0, 0.0]),
        make_candidate("too-expensive", 900_000, [1.0, 0.0]),
    ]
    ranked = rank_matches(
        candidates, query_embedding=query, budget=500_000, budget_headroom=1.1
    )
    assert [c["property_id"] for c in ranked] == ["affordable"]


def test_budget_headroom_allows_slightly_above():
    candidates = [make_candidate("stretch", 540_000, [1.0, 0.0])]
    ranked = rank_matches(
        candidates, query_embedding=[1.0, 0.0], budget=500_000, budget_headroom=1.1
    )
    assert len(ranked) == 1


def test_at_most_three_matches():
    candidates = [
        make_candidate(f"p{i}", 100_000, [1.0, float(i)]) for i in range(6)
    ]
    ranked = rank_matches(candidates, query_embedding=[1.0, 0.0], budget=None)
    assert len(ranked) == 3


def test_candidates_without_embedding_rank_last():
    query = [1.0, 0.0]
    candidates = [
        make_candidate("no-vector", 100_000, None),
        make_candidate("vector", 100_000, [1.0, 0.0]),
    ]
    ranked = rank_matches(candidates, query_embedding=query, budget=None)
    assert ranked[0]["property_id"] == "vector"


def test_no_query_embedding_falls_back_to_budget_only():
    candidates = [
        make_candidate("a", 100_000, [1.0, 0.0]),
        make_candidate("b", 900_000, [0.0, 1.0]),
    ]
    ranked = rank_matches(candidates, query_embedding=None, budget=200_000)
    assert [c["property_id"] for c in ranked] == ["a"]


# --- Text serialization ---------------------------------------------------


def test_property_text_contains_all_attributes():
    text = build_property_text(
        title="Sunny 3BR", location="Austin", property_type="House", price=750_000
    )
    for fragment in ("Sunny 3BR", "House", "Austin", "750,000"):
        assert fragment in text


def test_query_text_reflects_lead_preferences():
    lead = {
        "contact_info": {"city": "Austin"},
        "budget": 500_000,
        "intent": "Buy",
    }
    text = build_query_text(lead)
    assert "Austin" in text
    assert "500,000" in text


def test_menu_contains_title_price_and_reference_id():
    matches = [make_candidate("prop-1", 750_000, None)]
    menu = format_property_menu(matches, "USD")
    assert "Listing prop-1" in menu
    assert "USD 750,000" in menu
    assert "Ref: prop-1" in menu
