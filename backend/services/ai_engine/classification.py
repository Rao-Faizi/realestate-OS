"""Budget-based lead scoring (FTLD 3.3.4).

Thresholds come from per-instance environment configuration
([BUDGET_THRESHOLD_VALUE]) — never hardcoded business logic.
"""

from core.config import get_settings

VIP = "VIP"
HOT = "Hot"
WARM = "Warm"
COLD = "Cold"


def classify_budget(budget: float | None) -> str | None:
    """Map a budget to VIP/Hot/Warm/Cold; None until a budget is known."""
    if budget is None:
        return None
    settings = get_settings()
    if budget >= settings.budget_threshold_vip:
        return VIP
    if budget >= settings.budget_threshold_hot:
        return HOT
    if budget >= settings.budget_threshold_warm:
        return WARM
    return COLD
