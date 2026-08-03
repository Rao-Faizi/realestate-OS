"""Webhook authenticity checks for incoming Meta requests (FTLD 2.2)."""

import hashlib
import hmac


def verify_signature(raw_body: bytes, signature_header: str | None, app_secret: str) -> bool:
    """Validate the X-Hub-Signature-256 header against the raw body.

    Meta signs every webhook POST with HMAC-SHA256 using the app secret.
    """
    if not signature_header or not signature_header.startswith("sha256="):
        return False
    provided = signature_header.removeprefix("sha256=")
    expected = hmac.new(app_secret.encode(), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(provided, expected)
