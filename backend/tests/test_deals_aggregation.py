"""Deal aggregation tests — FTLD 11.3.3."""

from datetime import datetime, timezone

from services.deals.aggregation import aggregate_deals


def test_monthly_aggregation():
    deals = [
        {
            "commission_amount": 30000,
            "net_profit": 25000,
            "final_sale_value": 1000000,
            "closed_at": datetime(2026, 1, 10, tzinfo=timezone.utc),
        },
        {
            "commission_amount": 15000,
            "net_profit": 12000,
            "final_sale_value": 500000,
            "closed_at": datetime(2026, 2, 5, tzinfo=timezone.utc),
        },
    ]
    result = aggregate_deals(deals, period="monthly")
    assert result["total_commission"] == 45000
    assert result["total_net_profit"] == 37000
    assert len(result["periods"]) == 2
    assert result["periods"][0]["period"] == "2026-01"


def test_quarterly_aggregation():
    deals = [
        {
            "commission_amount": 10000,
            "net_profit": 8000,
            "final_sale_value": 400000,
            "closed_at": datetime(2026, 2, 1, tzinfo=timezone.utc),
        },
        {
            "commission_amount": 20000,
            "net_profit": 18000,
            "final_sale_value": 800000,
            "closed_at": datetime(2026, 4, 1, tzinfo=timezone.utc),
        },
    ]
    result = aggregate_deals(deals, period="quarterly")
    assert result["periods"][0]["period"] == "2026-Q1"
    assert result["periods"][1]["period"] == "2026-Q2"
