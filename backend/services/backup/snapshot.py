"""Weekly Firestore snapshots to cloud storage (FTLD 14.3.3)."""

from __future__ import annotations

import gzip
import json
import logging
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from google.api_core import exceptions as gcp_exceptions

from core.config import Settings, get_settings
from services.database.deals import list_deals_for_tenant
from services.database.leads import list_leads_for_tenant
from services.database.meetings import list_meetings_for_tenant
from services.database.properties import list_properties_for_tenant
from services.database.tenants import get_firestore_tenant_ids

logger = logging.getLogger("realestate_os.backup")


@dataclass(frozen=True)
class BackupResult:
    tenant_id: str
    object_path: str
    byte_size: int


def _serialize_document(value):
    if isinstance(value, datetime):
        return value.astimezone(timezone.utc).isoformat()
    if isinstance(value, dict):
        return {k: _serialize_document(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_serialize_document(item) for item in value]
    return value


def build_tenant_snapshot(tenant_id: str) -> dict:
    """Collect tenant-scoped operational data (isolated per tenant)."""
    return {
        "tenant_id": tenant_id,
        "exported_at": datetime.now(timezone.utc).isoformat(),
        "leads": _serialize_document(list_leads_for_tenant(tenant_id)),
        "properties": _serialize_document(list_properties_for_tenant(tenant_id)),
        "deals": _serialize_document(list_deals_for_tenant(tenant_id)),
        "meetings": _serialize_document(list_meetings_for_tenant(tenant_id)),
    }


def _compress_snapshot(snapshot: dict) -> bytes:
    payload = json.dumps(snapshot, separators=(",", ":"), sort_keys=True).encode("utf-8")
    return gzip.compress(payload)


def _get_storage_client(settings: Settings):
    """Reuse the instance Firebase service account for GCS uploads."""
    from google.cloud import storage
    from google.oauth2 import service_account

    key_path = settings.firebase_service_account_key_path.strip()
    project = settings.firebase_project_id.strip() or None
    if key_path:
        creds = service_account.Credentials.from_service_account_file(key_path)
        return storage.Client(credentials=creds, project=project)
    # Deployed environments: ADC from the runtime service account.
    return storage.Client(project=project)


def _upload_bytes_local(*, base_dir: str, object_path: str, data: bytes) -> str:
    """Persist a gzip snapshot under a local directory (development fallback)."""
    target = Path(base_dir) / object_path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)
    return str(target)


def _upload_bytes_gcs(
    *,
    bucket_name: str,
    object_path: str,
    data: bytes,
    settings: Settings,
) -> str:
    client = _get_storage_client(settings)
    bucket = client.bucket(bucket_name)
    blob = bucket.blob(object_path)
    blob.upload_from_string(data, content_type="application/gzip")
    return f"gs://{bucket_name}/{object_path}"


def _upload_bytes(
    *,
    bucket_name: str,
    object_path: str,
    data: bytes,
    settings: Settings | None = None,
) -> str:
    """Upload snapshot to GCS, with a development fallback to local disk."""
    cfg = settings or get_settings()
    try:
        return _upload_bytes_gcs(
            bucket_name=bucket_name,
            object_path=object_path,
            data=data,
            settings=cfg,
        )
    except (
        gcp_exceptions.NotFound,
        gcp_exceptions.Forbidden,
        gcp_exceptions.Unauthorized,
        FileNotFoundError,
    ) as exc:
        if not cfg.is_production:
            local_root = cfg.backup_local_path.strip() or "./.backups"
            local_path = _upload_bytes_local(
                base_dir=local_root,
                object_path=object_path,
                data=data,
            )
            logger.warning(
                "BACKUP_GCS_FALLBACK reason=%s local_path=%s",
                exc.__class__.__name__,
                local_path,
            )
            return local_path
        raise RuntimeError(
            "Cloud backup upload failed. Check bucket name, billing, and "
            "Storage permissions on the service account."
        ) from exc


def backup_tenant_snapshot(
    tenant_id: str,
    *,
    settings: Settings | None = None,
) -> BackupResult:
    """Compress and store one tenant snapshot under an isolated prefix."""
    cfg = settings or get_settings()
    bucket = cfg.cloud_storage_bucket_name.strip()
    if not bucket:
        raise RuntimeError("CLOUD_STORAGE_BUCKET_NAME is not configured.")

    snapshot = build_tenant_snapshot(tenant_id)
    compressed = _compress_snapshot(snapshot)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    object_path = f"backups/{tenant_id}/{stamp}.json.gz"
    stored_at = _upload_bytes(
        bucket_name=bucket,
        object_path=object_path,
        data=compressed,
        settings=cfg,
    )
    logger.info(
        "TENANT_BACKUP tenant=%s path=%s bytes=%s location=%s",
        tenant_id,
        object_path,
        len(compressed),
        stored_at,
    )
    return BackupResult(
        tenant_id=tenant_id,
        object_path=object_path,
        byte_size=len(compressed),
    )


def run_weekly_backups(settings: Settings | None = None) -> list[BackupResult]:
    """Snapshot every tenant configured in this instance."""
    cfg = settings or get_settings()
    tenant_ids = get_firestore_tenant_ids()
    if not tenant_ids:
        raise RuntimeError("No tenants found to back up.")
    return [backup_tenant_snapshot(tid, settings=cfg) for tid in tenant_ids]
