"""Instance manifest schema for the bootstrap pipeline (FTLD 16.3.1)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field, field_validator

HEX_COLOR = __import__("re").compile(r"^#[0-9a-fA-F]{6}$")


class TenantManifest(BaseModel):
    tenant_id: str = Field(min_length=1, max_length=60)
    company_name: str = Field(min_length=1, max_length=100)
    timezone: str = Field(min_length=1, max_length=60)
    currency: str = Field(min_length=3, max_length=3)
    theme_primary: str
    theme_secondary: str
    whatsapp_phone_id: str = ""

    @field_validator("currency")
    @classmethod
    def uppercase_currency(cls, value: str) -> str:
        return value.upper()

    @field_validator("theme_primary", "theme_secondary")
    @classmethod
    def validate_hex(cls, value: str) -> str:
        if not HEX_COLOR.match(value):
            raise ValueError("Theme colors must be 6-digit hex codes like #4F46E5")
        return value


class FirebaseManifest(BaseModel):
    project_id: str = Field(min_length=1)
    api_key: str = Field(min_length=1)
    auth_domain: str = Field(min_length=1)
    service_account_key_path: str = Field(min_length=1)


class DomainsManifest(BaseModel):
    frontend: str = Field(min_length=1)
    backend: str = Field(min_length=1)

    @field_validator("frontend", "backend")
    @classmethod
    def strip_trailing_slash(cls, value: str) -> str:
        return value.rstrip("/")


class MetaManifest(BaseModel):
    graph_api_token: str = Field(min_length=1)
    app_secret: str = Field(min_length=1)
    webhook_verify_token: str = Field(min_length=1)


class SecretsManifest(BaseModel):
    gemini_api_key: str = Field(min_length=1)
    control_plane_api_secret: str = Field(min_length=16)
    cron_secret: str = Field(min_length=16)


class AdminManifest(BaseModel):
    email: str = Field(min_length=3)
    role: Literal["Admin", "Agent"] = "Admin"


class ControlPlaneManifest(BaseModel):
    billing_status: Literal["trial", "active", "suspended"] = "trial"
    provisioning_state: Literal["pending", "provisioned", "live", "suspended"] = "pending"


class InstanceManifest(BaseModel):
    instance_id: str = Field(min_length=1, max_length=80, pattern=r"^[a-z0-9][a-z0-9-]*$")
    tenant: TenantManifest
    firebase: FirebaseManifest
    domains: DomainsManifest
    meta: MetaManifest
    secrets: SecretsManifest
    admin: AdminManifest | None = None
    control_plane: ControlPlaneManifest = Field(default_factory=ControlPlaneManifest)


def load_manifest(path: Path) -> InstanceManifest:
    """Load and validate a manifest JSON file."""
    data = json.loads(path.read_text(encoding="utf-8"))
    return InstanceManifest.model_validate(data)
