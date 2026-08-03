"""Deal aggregation for revenue dashboards (FTLD Ticket 11.3.3)."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone
from typing import Literal

Period = Literal["monthly", "quarterly"]


def _period_key(closed_at: datetime, period: Period) -> str:
    if closed_at.tzinfo is None:
        closed_at = closed_at.replace(tzinfo=timezone.utc)
    if period == "monthly":
        return closed_at.strftime("%Y-%m")
    quarter = (closed_at.month - 1) // 3 + 1
    return f"{closed_at.year}-Q{quarter}"


def aggregate_deals(
    deals: list[dict],
    *,
    period: Period = "monthly",
) -> dict:
    """Roll up commission and net profit by period plus totals."""
    buckets: dict[str, dict[str, float]] = defaultdict(
        lambda: {"commission_amount": 0.0, "net_profit": 0.0, "deal_count": 0}
    )
    total_commission = 0.0
    total_net_profit = 0.0
    total_sale_value = 0.0

    for deal in deals:
        closed_at = deal.get("closed_at")
        if not isinstance(closed_at, datetime):
            continue
        commission = float(deal.get("commission_amount") or 0)
        net_profit = float(deal.get("net_profit") or 0)
        sale_value = float(deal.get("final_sale_value") or 0)

        key = _period_key(closed_at, period)
        buckets[key]["commission_amount"] += commission
        buckets[key]["net_profit"] += net_profit
        buckets[key]["deal_count"] += 1

        total_commission += commission
        total_net_profit += net_profit
        total_sale_value += sale_value

    periods = [
        {
            "period": key,
            "commission_amount": round(values["commission_amount"], 2),
            "net_profit": round(values["net_profit"], 2),
            "deal_count": int(values["deal_count"]),
        }
        for key, values in sorted(buckets.items())
    ]

    return {
        "period_type": period,
        "total_commission": round(total_commission, 2),
        "total_net_profit": round(total_net_profit, 2),
        "total_sale_value": round(total_sale_value, 2),
        "deal_count": len(deals),
        "periods": periods,
    }
