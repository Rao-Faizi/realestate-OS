"""Provisioning pipeline tests — FTLD Ticket 16."""

import json
from pathlib import Path

import pytest

from provisioning.env_renderer import render_instance_env_files
from provisioning.manifest import InstanceManifest, load_manifest
from provisioning.scanner import scan_repository

REPO_ROOT = Path(__file__).resolve().parents[2]
EXAMPLE_MANIFEST = REPO_ROOT / "provisioning" / "instance.manifest.example.json"


SAMPLE_MANIFEST = {
    "instance_id": "test-client",
    "tenant": {
        "tenant_id": "testco",
        "company_name": "Test Co",
        "timezone": "UTC",
        "currency": "USD",
        "theme_primary": "#112233",
        "theme_secondary": "#445566",
        "whatsapp_phone_id": "999888777",
    },
    "firebase": {
        "project_id": "testco-os",
        "api_key": "PLACEHOLDER_KEY",
        "auth_domain": "testco-os.firebaseapp.com",
        "service_account_key_path": "./instances/test-client/key.json",
    },
    "domains": {
        "frontend": "https://crm.testco.com",
        "backend": "https://api.testco.com",
    },
    "meta": {
        "graph_api_token": "META_TOKEN_PLACEHOLDER",
        "app_secret": "META_SECRET_PLACEHOLDER",
        "webhook_verify_token": "VERIFY_TOKEN_PLACEHOLDER",
    },
    "secrets": {
        "gemini_api_key": "GEMINI_KEY_PLACEHOLDER",
        "control_plane_api_secret": "control-plane-secret-123456",
        "cron_secret": "cron-secret-1234567890",
    },
    "admin": {"email": "admin@testco.com", "role": "Admin"},
}


def test_example_manifest_is_valid():
    manifest = load_manifest(EXAMPLE_MANIFEST)
    assert manifest.instance_id == "acme-realty"
    assert manifest.tenant.currency == "USD"


def test_manifest_rejects_invalid_instance_id():
    bad = dict(SAMPLE_MANIFEST, instance_id="Invalid ID!")
    with pytest.raises(Exception):
        InstanceManifest.model_validate(bad)


def test_env_renderer_writes_files(tmp_path):
    manifest = InstanceManifest.model_validate(SAMPLE_MANIFEST)
    paths = render_instance_env_files(manifest, tmp_path)
    backend_text = paths["backend_env"].read_text(encoding="utf-8")
    frontend_text = paths["frontend_env"].read_text(encoding="utf-8")

    assert "FIREBASE_PROJECT_ID=testco-os" in backend_text
    assert "ALLOWED_ORIGINS=https://crm.testco.com" in backend_text
    assert "NEXT_PUBLIC_BACKEND_API_URL=https://api.testco.com" in frontend_text
    assert "WHATSAPP_PHONE_NUMBER_ID=999888777" in backend_text


def test_control_plane_record_excludes_secrets():
    from provisioning.control_plane_registry import build_instance_record

    manifest = InstanceManifest.model_validate(SAMPLE_MANIFEST)
    record = build_instance_record(manifest)
    serialized = json.dumps(record, default=str)
    assert "META_TOKEN" not in serialized
    assert "GEMINI_KEY" not in serialized
    assert "control-plane-secret" not in serialized
    assert record["firebase_project_id"] == "testco-os"


def test_zero_hardcoding_scan_passes():
    findings = scan_repository()
    assert findings == [], "\n".join(
        f"{f.path}:{f.line} [{f.label}] {f.snippet}" for f in findings
    )
