"""Invite-only account creation (SAD Section 1: no public sign-ups).

Creates a Firebase Auth user, mints the `tenant_id` and `role` custom
claims (the JWT contract required by FTLD 1.3.2 and enforced by the
Firestore Security Rules), and writes the `users` profile document.

Usage:
    python -m scripts.create_user --tenant acme --email admin@acme.com --role Admin
    python -m scripts.create_user --tenant acme --email agent@acme.com --role Agent \
        [--password <dev-only-password>] [--inactive]

Without --password the account is created with no usable password;
send the user a password-reset link to let them set one.
"""

import argparse
import sys

from scripts.user_ops import VALID_ROLES, create_user_record


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a PWA user (invite-only).")
    parser.add_argument("--tenant", required=True, help="tenant_id this user belongs to")
    parser.add_argument("--email", required=True, help="Work email used to log in")
    parser.add_argument("--role", required=True, choices=VALID_ROLES)
    parser.add_argument("--password", default=None, help="Optional (development only)")
    parser.add_argument("--inactive", action="store_true", help="Create the account disabled")
    args = parser.parse_args()

    try:
        uid, reset_link = create_user_record(
            tenant_id=args.tenant,
            email=args.email,
            role=args.role,
            password=args.password,
            inactive=args.inactive,
        )
    except ValueError as exc:
        sys.exit(f"error: {exc}")

    print(f"User created: {uid}")
    print(f"  email:  {args.email}")
    print(f"  tenant: {args.tenant}")
    print(f"  role:   {args.role}")
    if args.password:
        print("  password: (as provided — development only)")
    elif reset_link:
        print(f"  password reset link: {reset_link}")


if __name__ == "__main__":
    main()
