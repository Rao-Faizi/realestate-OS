"""Dataset collectors for Admin export (FTLD Ticket 14)."""

from __future__ import annotations

from typing import Any, Literal

from services.database.deals import list_deals_for_tenant
from services.database.leads import list_leads_for_tenant
from services.database.properties import list_properties_for_tenant
from services.export.flatten import flatten_document, rows_to_csv

DatasetName = Literal["leads", "properties", "deals"]
VALID_DATASETS: tuple[DatasetName, ...] = ("leads", "properties", "deals")


def _flatten_leads(leads: list[dict]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for lead in leads:
        row = flatten_document(lead)
        contact = lead.get("contact_info") or {}
        row.setdefault("contact_info.name", contact.get("name"))
        row.setdefault("contact_info.email", contact.get("email"))
        row.setdefault("contact_info.city", contact.get("city"))
        rows.append(row)
    return rows


def _flatten_properties(properties: list[dict]) -> list[dict[str, Any]]:
    return [flatten_document(item) for item in properties]


def _flatten_deals(deals: list[dict]) -> list[dict[str, Any]]:
    return [flatten_document(item) for item in deals]


def collect_dataset(tenant_id: str, dataset: DatasetName) -> list[dict[str, Any]]:
    if dataset == "leads":
        return _flatten_leads(list_leads_for_tenant(tenant_id))
    if dataset == "properties":
        return _flatten_properties(list_properties_for_tenant(tenant_id))
    return _flatten_deals(list_deals_for_tenant(tenant_id))


def collect_export_payload(
    tenant_id: str,
    datasets: list[DatasetName],
) -> dict[str, list[dict[str, Any]]]:
    unique = [name for name in VALID_DATASETS if name in datasets]
    return {name: collect_dataset(tenant_id, name) for name in unique}


def dataset_to_csv(rows: list[dict[str, Any]]) -> str:
    return rows_to_csv(rows)


def total_record_count(payload: dict[str, list[dict[str, Any]]]) -> int:
    return sum(len(rows) for rows in payload.values())
