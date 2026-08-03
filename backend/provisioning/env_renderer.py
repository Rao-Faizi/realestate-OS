"""Render per-instance environment files from a manifest (FTLD 16.3.1)."""

from __future__ import annotations

from pathlib import Path

from provisioning.manifest import InstanceManifest

REPO_ROOT = Path(__file__).resolve().parents[2]
TEMPLATE_DIR = REPO_ROOT / "provisioning" / "templates"


def _render_template(template_name: str, variables: dict[str, str]) -> str:
    template = (TEMPLATE_DIR / template_name).read_text(encoding="utf-8")
    for key, value in variables.items():
        template = template.replace(f"{{{{{key}}}}}", value)
    return template


def _template_variables(manifest: InstanceManifest) -> dict[str, str]:
    return {
        "INSTANCE_ID": manifest.instance_id,
        "FIREBASE_SERVICE_ACCOUNT_KEY_PATH": manifest.firebase.service_account_key_path,
        "FIREBASE_PROJECT_ID": manifest.firebase.project_id,
        "FIREBASE_API_KEY": manifest.firebase.api_key,
        "FIREBASE_AUTH_DOMAIN": manifest.firebase.auth_domain,
        "GEMINI_API_KEY": manifest.secrets.gemini_api_key,
        "CRON_SECRET": manifest.secrets.cron_secret,
        "META_GRAPH_API_TOKEN": manifest.meta.graph_api_token,
        "META_APP_SECRET": manifest.meta.app_secret,
        "WHATSAPP_WEBHOOK_VERIFY_TOKEN": manifest.meta.webhook_verify_token,
        "WHATSAPP_PHONE_NUMBER_ID": manifest.tenant.whatsapp_phone_id,
        "CONTROL_PLANE_API_SECRET": manifest.secrets.control_plane_api_secret,
        "ALLOWED_ORIGINS": manifest.domains.frontend,
        "BACKEND_API_URL": manifest.domains.backend,
    }


def render_instance_env_files(
    manifest: InstanceManifest,
    output_dir: Path,
) -> dict[str, Path]:
    """Write backend `.env` and frontend `.env.local` for an instance."""
    output_dir.mkdir(parents=True, exist_ok=True)
    variables = _template_variables(manifest)

    backend_path = output_dir / "backend.env"
    frontend_path = output_dir / "frontend.env.local"

    backend_path.write_text(
        _render_template("backend.env.template", variables),
        encoding="utf-8",
    )
    frontend_path.write_text(
        _render_template("frontend.env.local.template", variables),
        encoding="utf-8",
    )

    return {"backend_env": backend_path, "frontend_env": frontend_path}
