"""Flatten nested Firestore documents for export (FTLD 14.3.1)."""

from __future__ import annotations

from datetime import datetime
from typing import Any


def _serialize_value(value: Any) -> Any:
    if isinstance(value, datetime):
        return value.astimezone().isoformat()
    if isinstance(value, list):
        if value and all(isinstance(item, (int, float)) for item in value):
            return ",".join(str(item) for item in value)
        return "; ".join(str(_serialize_value(item)) for item in value)
    if isinstance(value, dict):
        return "; ".join(f"{k}={_serialize_value(v)}" for k, v in value.items() if v is not None)
    return value


def flatten_document(document: dict, *, prefix: str = "") -> dict[str, Any]:
    """Map nested JSON into flat spreadsheet columns."""
    flat: dict[str, Any] = {}
    for key, value in document.items():
        column = f"{prefix}{key}" if not prefix else f"{prefix}.{key}"
        if isinstance(value, dict):
            flat.update(flatten_document(value, prefix=column))
        else:
            flat[column] = _serialize_value(value)
    return flat


def rows_to_csv(rows: list[dict[str, Any]]) -> str:
    """Render flattened rows as CSV text."""
    import csv
    import io

    fieldnames: list[str] = []
    seen: set[str] = set()
    for row in rows:
        for key in row:
            if key not in seen:
                seen.add(key)
                fieldnames.append(key)

    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=fieldnames, extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow({k: row.get(k, "") for k in fieldnames})
    return buffer.getvalue()
