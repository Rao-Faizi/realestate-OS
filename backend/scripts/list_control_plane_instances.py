"""List Control Plane instance records (FTLD 16.3.3).

Run from the platform owner's machine with Control Plane Firebase
credentials configured — never from a tenant instance deployment.

Usage:
    python -m scripts.list_control_plane_instances
"""

from __future__ import annotations

import json

from provisioning.control_plane_registry import list_instances


def main() -> None:
    records = list_instances()
    if not records:
        print("No Control Plane instance records found.")
        return
    for record in sorted(records, key=lambda r: r.get("instance_id", "")):
        print(json.dumps(record, default=str, indent=2))
        print()


if __name__ == "__main__":
    main()
