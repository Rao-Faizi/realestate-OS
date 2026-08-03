"""Control Plane instance registry (FTLD 16.3.3).

Stores billing/provisioning metadata in the platform owner's
separate Firebase project. No tenant service account credentials
or operational Firestore paths are ever written here.
"""

from __future__ import annotations

from datetime import datetime, timezone

import firebase_admin
from firebase_admin import credentials, firestore

from core.config import get_settings
from provisioning.manifest import InstanceManifest

INSTANCES_COLLECTION = "instances"
_cp_app: firebase_admin.App | None = None


def _get_control_plane_app() -> firebase_admin.App:
    global _cp_app
    if _cp_app is not None:
        return _cp_app

    settings = get_settings()
    key_path = settings.control_plane_firebase_service_account_key_path
    project_id = settings.control_plane_firebase_project_id
    if not key_path or not project_id:
        raise RuntimeError(
            "Control Plane Firebase is not configured. Set "
            "CONTROL_PLANE_FIREBASE_SERVICE_ACCOUNT_KEY_PATH and "
            "CONTROL_PLANE_FIREBASE_PROJECT_ID on the platform owner machine."
        )

    cred = credentials.Certificate(key_path)
    _cp_app = firebase_admin.initialize_app(
        cred,
        {"projectId": project_id},
        name="control-plane-registry",
    )
    return _cp_app


def get_control_plane_firestore() -> firestore.firestore.Client:
    return firestore.client(_get_control_plane_app())


def build_instance_record(manifest: InstanceManifest) -> dict:
    """Metadata-only record — no secrets, no tenant DB credentials."""
    now = datetime.now(timezone.utc)
    return {
        "instance_id": manifest.instance_id,
        "tenant_id": manifest.tenant.tenant_id,
        "company_name": manifest.tenant.company_name,
        "firebase_project_id": manifest.firebase.project_id,
        "frontend_domain": manifest.domains.frontend,
        "backend_domain": manifest.domains.backend,
        "whatsapp_phone_id": manifest.tenant.whatsapp_phone_id,
        "billing_status": manifest.control_plane.billing_status,
        "provisioning_state": manifest.control_plane.provisioning_state,
        "created_at": now,
        "updated_at": now,
    }


def register_instance(manifest: InstanceManifest) -> str:
    """Upsert the Control Plane record for a newly stamped instance."""
    db = get_control_plane_firestore()
    doc_ref = db.collection(INSTANCES_COLLECTION).document(manifest.instance_id)
    record = build_instance_record(manifest)
    if doc_ref.get().exists:
        record.pop("created_at", None)
    doc_ref.set(record, merge=True)
    return doc_ref.id


def list_instances() -> list[dict]:
    db = get_control_plane_firestore()
    return [doc.to_dict() or {} for doc in db.collection(INSTANCES_COLLECTION).stream()]
