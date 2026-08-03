"""Export flattening tests — FTLD Ticket 14.3.1."""

from datetime import datetime, timezone

from services.export.datasets import collect_dataset
from services.export.flatten import flatten_document, rows_to_csv


def test_flatten_nested_contact_info():
    row = flatten_document(
        {
            "lead_id": "l1",
            "contact_info": {"name": "Jane", "city": "Austin", "email": "j@x.com"},
            "budget": 500000,
        }
    )
    assert row["contact_info.name"] == "Jane"
    assert row["contact_info.city"] == "Austin"
    assert row["contact_info.email"] == "j@x.com"
    assert row["budget"] == 500000


def test_csv_maps_nested_columns():
    rows = [
        {
            "lead_id": "l1",
            "contact_info.name": "Jane",
            "contact_info.email": "j@x.com",
        }
    ]
    csv_text = rows_to_csv(rows)
    assert "contact_info.name" in csv_text
    assert "Jane" in csv_text


def test_collect_leads_flattens_contact_info(monkeypatch):
    monkeypatch.setattr(
        "services.export.datasets.list_leads_for_tenant",
        lambda tid: [
            {
                "lead_id": "l1",
                "tenant_id": tid,
                "contact_info": {"name": "Sam", "email": "s@x.com", "city": "Dallas"},
                "created_at": datetime(2026, 1, 2, tzinfo=timezone.utc),
            }
        ],
    )
    rows = collect_dataset("acme", "leads")
    assert rows[0]["contact_info.name"] == "Sam"
    assert "2026" in str(rows[0]["created_at"])
