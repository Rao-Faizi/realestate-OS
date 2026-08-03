"""Firebase Admin SDK initialization for this instance.

The Admin SDK bypasses Firestore Security Rules, so every service that
uses this module MUST scope its queries by tenant_id in application
code (SAD Section 3 / TAD Section 2.3). Credentials come exclusively
from environment configuration.
"""

import firebase_admin
from firebase_admin import auth, credentials, firestore

from core.config import get_settings

_app: firebase_admin.App | None = None


def get_app() -> firebase_admin.App:
    global _app
    if _app is not None:
        return _app

    settings = get_settings()
    if settings.firebase_service_account_key_path:
        cred = credentials.Certificate(settings.firebase_service_account_key_path)
        _app = firebase_admin.initialize_app(
            cred, {"projectId": settings.firebase_project_id or None}
        )
    else:
        # Falls back to GOOGLE_APPLICATION_CREDENTIALS / ADC in deployed environments.
        _app = firebase_admin.initialize_app()
    return _app


def get_firestore() -> firestore.firestore.Client:
    return firestore.client(get_app())


def get_auth():
    get_app()
    return auth
