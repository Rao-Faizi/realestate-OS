"""Update a Control Plane instance record (FTLD 16.3.3).

Usage:
    python -m scripts.update_control_plane_instance --instance acme-realty --state live
    python -m scripts.update_control_plane_instance --instance acme-realty --billing suspended
"""

from __future__ import annotations

import argparse
import sys
from datetime import datetime, timezone

from provisioning.control_plane_registry import get_control_plane_firestore


def main() -> None:
    parser = argparse.ArgumentParser(description="Update Control Plane instance metadata.")
    parser.add_argument("--instance", required=True, help="instance_id")
    parser.add_argument(
        "--state",
        choices=["pending", "provisioned", "live", "suspended"],
        default=None,
        help="provisioning_state",
    )
    parser.add_argument(
        "--billing",
        choices=["trial", "active", "suspended"],
        default=None,
        help="billing_status",
    )
    args = parser.parse_args()

    if not args.state and not args.billing:
        sys.exit("error: provide --state and/or --billing")

    db = get_control_plane_firestore()
    doc_ref = db.collection("instances").document(args.instance)
    if not doc_ref.get().exists:
        sys.exit(f"error: instance '{args.instance}' not found in Control Plane")

    updates: dict = {"updated_at": datetime.now(timezone.utc)}
    if args.state:
        updates["provisioning_state"] = args.state
    if args.billing:
        updates["billing_status"] = args.billing
    doc_ref.update(updates)
    print(f"Updated Control Plane record: {args.instance}")
    for key, value in updates.items():
        if key != "updated_at":
            print(f"  {key}: {value}")


if __name__ == "__main__":
    main()
