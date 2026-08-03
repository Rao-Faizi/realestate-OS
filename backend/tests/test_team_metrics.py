"""Team metrics aggregation tests — FTLD Ticket 12.3.2."""

from services.team.metrics import build_agent_metrics


def test_metrics_filter_by_assigned_agent_id():
    agents = [
        {"user_id": "agent-1", "email": "a1@test.com", "is_active": True},
        {"user_id": "agent-2", "email": "a2@test.com", "is_active": True},
    ]
    leads = [
        {"assigned_agent_id": "agent-1"},
        {"assigned_agent_id": "agent-1"},
        {"assigned_agent_id": "agent-2"},
        {"assigned_agent_id": None},
    ]
    meetings = [
        {"assigned_agent_id": "agent-1", "status": "Booked"},
        {"assigned_agent_id": "agent-1", "status": "Cancelled"},
    ]
    deals = [
        {"assigned_agent_id": "agent-2", "net_profit": 5000},
        {"assigned_agent_id": "agent-2", "net_profit": 3000},
    ]

    metrics = build_agent_metrics(
        agents=agents, leads=leads, meetings=meetings, deals=deals
    )
    by_id = {row["user_id"]: row for row in metrics}

    assert by_id["agent-1"]["assigned_leads"] == 2
    assert by_id["agent-1"]["meetings_booked"] == 1
    assert by_id["agent-1"]["deals_closed"] == 0
    assert by_id["agent-2"]["assigned_leads"] == 1
    assert by_id["agent-2"]["deals_closed"] == 2
    assert by_id["agent-2"]["revenue_generated"] == 8000.0
