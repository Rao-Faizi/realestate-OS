"""Weekly backup task endpoint tests — FTLD Ticket 14."""

import pytest
from fastapi.testclient import TestClient

from core.config import get_settings
from main import app

client = TestClient(app)
CRON_SECRET = "cron-secret-123456"


@pytest.fixture(autouse=True)
def clean_overrides(monkeypatch):
    monkeypatch.setenv("CRON_SECRET", CRON_SECRET)
    monkeypatch.setenv("CLOUD_STORAGE_BUCKET_NAME", "tenant-backups")
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def cron_headers() -> dict[str, str]:
    return {"X-Cron-Secret": CRON_SECRET}


def test_weekly_backup_requires_cron_secret():
    response = client.post("/api/tasks/weekly-backup")
    assert response.status_code == 401


def test_weekly_backup_runs(monkeypatch):
    monkeypatch.setattr(
        "api.tasks.run_weekly_backups",
        lambda settings: [
            type(
                "R",
                (),
                {
                    "tenant_id": "acme",
                    "object_path": "backups/acme/20260101.json.gz",
                    "byte_size": 128,
                },
            )()
        ],
    )
    response = client.post("/api/tasks/weekly-backup", headers=cron_headers())
    assert response.status_code == 200
    body = response.json()
    assert body["backups"][0]["tenant_id"] == "acme"
