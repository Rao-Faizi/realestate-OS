"""Offer evaluation for the negotiation engine (FTLD Ticket 10).

Pure logic — compares a customer's numeric offer against the public
list price and the hidden minimum_acceptable_price (which never
leaves the backend negotiation node).
"""

from enum import Enum


class OfferVerdict(str, Enum):
    """Outcome of comparing an offer to list + hidden minimum."""

    SERIOUS = "Serious"
    """Below list price but at/above the hidden minimum — flag + notify."""

    TOO_LOW = "TooLow"
    """Below the hidden minimum — politely decline without revealing it."""

    AT_OR_ABOVE_ASKING = "AtOrAboveAsking"
    """At or above the public list price."""

    NO_MINIMUM = "NoMinimum"
    """Listing has no hidden floor configured — treat as general inquiry."""


def evaluate_offer(
    *,
    offer: float,
    list_price: float,
    minimum_acceptable_price: float | None,
) -> OfferVerdict:
    """Classify a numeric offer (FTLD 10.3.2)."""
    if offer >= list_price:
        return OfferVerdict.AT_OR_ABOVE_ASKING
    if minimum_acceptable_price is None:
        return OfferVerdict.NO_MINIMUM
    if offer >= minimum_acceptable_price:
        return OfferVerdict.SERIOUS
    return OfferVerdict.TOO_LOW
