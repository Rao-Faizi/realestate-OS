"""Signature verification tests — FTLD 2.2 (Meta signature token)."""

import hashlib
import hmac

from services.whatsapp.security import verify_signature

SECRET = "test-app-secret"
BODY = b'{"object":"whatsapp_business_account"}'


def sign(body: bytes, secret: str) -> str:
    return "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()


def test_valid_signature_accepted():
    assert verify_signature(BODY, sign(BODY, SECRET), SECRET)


def test_wrong_secret_rejected():
    assert not verify_signature(BODY, sign(BODY, "other-secret"), SECRET)


def test_tampered_body_rejected():
    assert not verify_signature(b'{"tampered":true}', sign(BODY, SECRET), SECRET)


def test_missing_header_rejected():
    assert not verify_signature(BODY, None, SECRET)


def test_malformed_header_rejected():
    assert not verify_signature(BODY, "md5=abcdef", SECRET)
