"""Backup snapshot tests — FTLD Ticket 14.3.3."""

import gzip
import json
from pathlib import Path

import pytest
from google.api_core import exceptions as gcp_exceptions

from core.config import Settings, get_settings
from services.backup.snapshot import (
    backup_tenant_snapshot,
    build_tenant_snapshot,
    run_weekly_backups,
)


@pytest.fixture(autouse=True)
def clear_settings_cache():
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def test_snapshot_isolates_tenant_data(monkeypatch):
    monkeypatch.setattr(
        "services.backup.snapshot.list_leads_for_tenant",
        lambda tid: [{"lead_id": "l1", "tenant_id": tid}],
    )
    monkeypatch.setattr(
        "services.backup.snapshot.list_properties_for_tenant",
        lambda tid: [{"property_id": "p1", "tenant_id": tid}],
    )
    monkeypatch.setattr(
        "services.backup.snapshot.list_deals_for_tenant",
        lambda tid: [{"deal_id": "d1", "tenant_id": tid}],
    )
    monkeypatch.setattr(
        "services.backup.snapshot.list_meetings_for_tenant",
        lambda tid: [{"meeting_id": "m1", "tenant_id": tid}],
    )

    snapshot = build_tenant_snapshot("acme")
    assert snapshot["tenant_id"] == "acme"
    assert snapshot["leads"][0]["tenant_id"] == "acme"


def test_backup_uploads_tenant_scoped_object(monkeypatch):
    uploads: list[tuple[str, str, bytes]] = []

    def fake_upload(*, bucket_name, object_path, data, settings=None):
        uploads.append((bucket_name, object_path, data))
        return f"gs://{bucket_name}/{object_path}"

    monkeypatch.setattr("services.backup.snapshot._upload_bytes", fake_upload)
    monkeypatch.setattr(
        "services.backup.snapshot.build_tenant_snapshot",
        lambda tenant_id: {"tenant_id": tenant_id, "leads": []},
    )

    settings = Settings(
        cloud_storage_bucket_name="tenant-backups",
        cron_secret="secret",
    )
    result = backup_tenant_snapshot("acme", settings=settings)
    assert result.tenant_id == "acme"
    assert result.object_path.startswith("backups/acme/")
    assert result.object_path.endswith(".json.gz")
    assert uploads[0][0] == "tenant-backups"
    assert uploads[0][1] == result.object_path

    payload = json.loads(gzip.decompress(uploads[0][2]))
    assert payload["tenant_id"] == "acme"


def test_run_weekly_backups_all_tenants(monkeypatch):
    monkeypatch.setattr(
        "services.backup.snapshot.get_firestore_tenant_ids",
        lambda: ["acme", "beta"],
    )
    calls: list[str] = []
    monkeypatch.setattr(
        "services.backup.snapshot.backup_tenant_snapshot",
        lambda tenant_id, settings=None: calls.append(tenant_id) or type(
            "R",
            (),
            {"tenant_id": tenant_id, "object_path": f"backups/{tenant_id}/x.json.gz", "byte_size": 10},
        )(),
    )
    results = run_weekly_backups(
        Settings(cloud_storage_bucket_name="tenant-backups", cron_secret="secret")
    )
    assert calls == ["acme", "beta"]
    assert len(results) == 2


def test_storage_client_uses_service_account_file(monkeypatch):
    captured: dict = {}

    class FakeClient:
        def __init__(self, *, credentials=None, project=None):
            captured["credentials"] = credentials
            captured["project"] = project

    monkeypatch.setattr(
        "google.oauth2.service_account.Credentials.from_service_account_file",
        lambda path: f"creds-for:{path}",
    )
    monkeypatch.setattr("google.cloud.storage.Client", FakeClient)

    from services.backup.snapshot import _get_storage_client

    settings = Settings(
        firebase_service_account_key_path="./serviceAccountKey.json",
        firebase_project_id="realestate-os-live",
    )
    client = _get_storage_client(settings)
    assert isinstance(client, FakeClient)
    assert captured["credentials"] == "creds-for:./serviceAccountKey.json"
    assert captured["project"] == "realestate-os-live"


def test_gcs_failure_falls_back_to_local_in_development(monkeypatch, tmp_path):
    monkeypatch.setattr(
        "services.backup.snapshot._upload_bytes_gcs",
        lambda **kwargs: (_ for _ in ()).throw(gcp_exceptions.NotFound("missing bucket")),
    )
    settings = Settings(
        environment="development",
        cloud_storage_bucket_name="tenant-backups",
        backup_local_path=str(tmp_path),
    )
    from services.backup.snapshot import _upload_bytes

    location = _upload_bytes(
        bucket_name="tenant-backups",
        object_path="backups/acme/test.json.gz",
        data=b"data",
        settings=settings,
    )
    assert location.startswith(str(tmp_path))
    assert Path(location).exists()
