"""Deal calculation tests — FTLD 11.3.2."""

from services.deals.calculations import calculate_deal_amounts


def test_net_profit_formula():
    commission, net = calculate_deal_amounts(
        final_sale_value=1_000_000,
        commission_percent=3,
        expenses=5_000,
    )
    assert commission == 30_000
    assert net == 25_000


def test_zero_expenses():
    commission, net = calculate_deal_amounts(
        final_sale_value=500_000,
        commission_percent=2.5,
        expenses=0,
    )
    assert commission == 12_500
    assert net == 12_500


def test_fractional_commission():
    commission, net = calculate_deal_amounts(
        final_sale_value=750_000,
        commission_percent=2.75,
        expenses=1_250.50,
    )
    assert round(commission, 2) == 20625.0
    assert round(net, 2) == 19374.5
