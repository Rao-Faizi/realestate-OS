"""Deal financial calculations (FTLD Ticket 11.3.2)."""


def calculate_deal_amounts(
    *,
    final_sale_value: float,
    commission_percent: float,
    expenses: float,
) -> tuple[float, float]:
    """Return (commission_amount, net_profit).

    Net profit = (Sale Value × Commission %) − Expenses
    """
    commission_amount = final_sale_value * (commission_percent / 100.0)
    net_profit = commission_amount - expenses
    return commission_amount, net_profit
