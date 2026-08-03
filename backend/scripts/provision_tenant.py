"""Provision the tenant document for this instance.

Per the Single-Tenant Multi-Instance model (TAD Section 2) each
deployed instance normally hosts exactly one tenant. This script
creates the `tenants` document — clients cannot (Firestore rules
deny all client-side tenant creation).

Usage:
    python -m scripts.provision_tenant --company "Acme Realty" \
        --timezone "America/Chicago" --currency USD \
        [--tenant-id acme] [--primary "#4F46E5"] [--secondary "#0F172A"] \
        [--whatsapp-phone-id 1234567890]
"""

import argparse
import sys

from scripts.tenant_ops import HEX_COLOR, provision_tenant_record, slugify


def main() -> None:
    parser = argparse.ArgumentParser(description="Provision the tenant for this instance.")
    parser.add_argument("--company", required=True, help="Public-facing company name")
    parser.add_argument("--timezone", required=True, help='IANA timezone, e.g. "America/Chicago"')
    parser.add_argument("--currency", required=True, help="ISO 4217 currency code, e.g. USD")
    parser.add_argument("--tenant-id", default=None, help="Explicit tenant id (default: slug of company)")
    parser.add_argument("--primary", required=True, help="Primary brand color (hex)")
    parser.add_argument("--secondary", required=True, help="Secondary brand color (hex)")
    parser.add_argument("--whatsapp-phone-id", default="", help="Meta WhatsApp Phone Number ID")
    args = parser.parse_args()

    for label, color in (("--primary", args.primary), ("--secondary", args.secondary)):
        if not HEX_COLOR.match(color):
            sys.exit(f"error: {label} must be a hex color like #4F46E5")

    tenant_id = args.tenant_id or slugify(args.company)
    try:
        provision_tenant_record(
            tenant_id=tenant_id,
            company_name=args.company,
            timezone=args.timezone,
            currency=args.currency,
            theme_primary=args.primary,
            theme_secondary=args.secondary,
            whatsapp_phone_id=args.whatsapp_phone_id,
        )
    except ValueError as exc:
        sys.exit(f"error: {exc}")

    print(f"Tenant provisioned: {tenant_id}")
    print(f"  company:  {args.company}")
    print(f"  timezone: {args.timezone}")
    print(f"  currency: {args.currency.upper()}")


if __name__ == "__main__":
    main()
