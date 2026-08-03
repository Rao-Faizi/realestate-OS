"""Team performance metrics (FTLD Ticket 12.3.2)."""

from __future__ import annotations

from collections import defaultdict


def build_agent_metrics(
    *,
    agents: list[dict],
    leads: list[dict],
    meetings: list[dict],
    deals: list[dict],
) -> list[dict]:
    """Roll up assigned leads, meetings, deals, and revenue per agent."""
    metrics: dict[str, dict] = {
        agent["user_id"]: {
            "user_id": agent["user_id"],
            "email": agent.get("email"),
            "is_active": agent.get("is_active", True),
            "assigned_leads": 0,
            "meetings_booked": 0,
            "deals_closed": 0,
            "revenue_generated": 0.0,
        }
        for agent in agents
        if agent.get("user_id")
    }

    for lead in leads:
        agent_id = lead.get("assigned_agent_id")
        if agent_id and agent_id in metrics:
            metrics[agent_id]["assigned_leads"] += 1

    for meeting in meetings:
        if meeting.get("status") == "Cancelled":
            continue
        agent_id = meeting.get("assigned_agent_id")
        if agent_id and agent_id in metrics:
            metrics[agent_id]["meetings_booked"] += 1

    for deal in deals:
        agent_id = deal.get("assigned_agent_id")
        if agent_id and agent_id in metrics:
            metrics[agent_id]["deals_closed"] += 1
            metrics[agent_id]["revenue_generated"] += float(deal.get("net_profit") or 0)

    return [
        {
            **row,
            "revenue_generated": round(row["revenue_generated"], 2),
        }
        for row in sorted(metrics.values(), key=lambda r: r["email"] or "")
    ]
