"""Stamp out a new client instance from a manifest (FTLD Ticket 16).

Usage:
    python -m scripts.provision_instance --manifest ../provisioning/instance.manifest.example.json --dry-run
    python -m scripts.provision_instance --manifest ./my-client.json

The manifest drives all per-instance values. Application source code is
never modified (TAD Section 2.5 / Zero-Hardcoding Mandate).
"""

from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

from dotenv import dotenv_values

from provisioning.control_plane_registry import register_instance
from provisioning.env_renderer import render_instance_env_files
from provisioning.manifest import load_manifest
from scripts.tenant_ops import provision_tenant_record
from scripts.user_ops import create_user_record

REPO_ROOT = Path(__file__).resolve().parents[2]


def _apply_backend_env(env_path: Path) -> None:
    for key, value in dotenv_values(env_path).items():
        if value is not None:
            os.environ[key] = value


def _print_checklist(manifest_path: Path, output_dir: Path, manifest) -> None:
    webhook = f"{manifest.domains.backend}/webhooks/whatsapp"
    print("\n=== Instance provisioning complete ===")
    print(f"  instance_id:   {manifest.instance_id}")
    print(f"  tenant_id:     {manifest.tenant.tenant_id}")
    print(f"  manifest:      {manifest_path}")
    print(f"  env output:    {output_dir}")
    print("\n--- Deploy checklist ---")
    print(f"1. Firebase project: {manifest.firebase.project_id}")
    print("   npx -y firebase-tools@latest use", manifest.firebase.project_id)
    print("   npx -y firebase-tools@latest deploy --only auth,firestore")
    print(f"2. Backend env: copy {output_dir / 'backend.env'} -> backend/.env")
    print(f"3. Frontend env: copy {output_dir / 'frontend.env.local'} -> frontend/.env.local")
    print(f"4. Meta webhook URL: {webhook}")
    print(f"   Verify token: (from manifest meta.webhook_verify_token)")
    print(f"5. Deploy backend to: {manifest.domains.backend}")
    print(f"6. Deploy frontend to: {manifest.domains.frontend}")
    print("7. Update Control Plane record provisioning_state to 'live' when verified.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Provision a new RealEstate-OS instance.")
    parser.add_argument(
        "--manifest",
        required=True,
        help="Path to instance.manifest.json parameter file",
    )
    parser.add_argument(
        "--output-dir",
        default=None,
        help="Directory for rendered env files (default: instances/<instance_id>/)",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate manifest and render env files only — no Firebase writes",
    )
    parser.add_argument(
        "--skip-tenant",
        action="store_true",
        help="Skip tenant document + admin user creation",
    )
    parser.add_argument(
        "--skip-control-plane",
        action="store_true",
        help="Skip Control Plane registry write",
    )
    args = parser.parse_args()

    manifest_path = Path(args.manifest).resolve()
    if not manifest_path.exists():
        sys.exit(f"error: manifest not found: {manifest_path}")

    manifest = load_manifest(manifest_path)
    output_dir = Path(args.output_dir) if args.output_dir else REPO_ROOT / "instances" / manifest.instance_id

    rendered = render_instance_env_files(manifest, output_dir)
    print(f"Rendered backend env:  {rendered['backend_env']}")
    print(f"Rendered frontend env: {rendered['frontend_env']}")

    if args.dry_run:
        print("\nDry run — no Firebase or Control Plane writes performed.")
        _print_checklist(manifest_path, output_dir, manifest)
        return

    _apply_backend_env(rendered["backend_env"])

    if not args.skip_tenant:
        provision_tenant_record(
            tenant_id=manifest.tenant.tenant_id,
            company_name=manifest.tenant.company_name,
            timezone=manifest.tenant.timezone,
            currency=manifest.tenant.currency,
            theme_primary=manifest.tenant.theme_primary,
            theme_secondary=manifest.tenant.theme_secondary,
            whatsapp_phone_id=manifest.tenant.whatsapp_phone_id,
        )
        print(f"Tenant provisioned: {manifest.tenant.tenant_id}")

        if manifest.admin:
            uid, reset_link = create_user_record(
                tenant_id=manifest.tenant.tenant_id,
                email=manifest.admin.email,
                role=manifest.admin.role,
            )
            print(f"Admin user created: {uid} ({manifest.admin.email})")
            if reset_link:
                print(f"  password reset link: {reset_link}")

    if not args.skip_control_plane:
        try:
            instance_id = register_instance(manifest)
            print(f"Control Plane record registered: {instance_id}")
        except RuntimeError as exc:
            print(f"Control Plane registration skipped: {exc}")

    _print_checklist(manifest_path, output_dir, manifest)


if __name__ == "__main__":
    main()
