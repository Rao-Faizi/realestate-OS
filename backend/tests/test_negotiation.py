"""Offer evaluation tests — FTLD 10.3.2."""

import pytest

from services.ai_engine.negotiation import OfferVerdict, evaluate_offer


@pytest.mark.parametrize(
    "offer,list_price,minimum,expected",
    [
        (800_000, 750_000, 700_000, OfferVerdict.AT_OR_ABOVE_ASKING),
        (750_000, 750_000, 700_000, OfferVerdict.AT_OR_ABOVE_ASKING),
        (720_000, 750_000, 700_000, OfferVerdict.SERIOUS),
        (700_000, 750_000, 700_000, OfferVerdict.SERIOUS),
        (699_999, 750_000, 700_000, OfferVerdict.TOO_LOW),
        (720_000, 750_000, None, OfferVerdict.NO_MINIMUM),
    ],
)
def test_evaluate_offer(offer, list_price, minimum, expected):
    assert (
        evaluate_offer(
            offer=offer,
            list_price=list_price,
            minimum_acceptable_price=minimum,
        )
        == expected
    )
