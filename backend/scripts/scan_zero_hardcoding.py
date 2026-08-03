"""Static zero-hardcoding scan (FTLD 16.3.2).

Usage:
    python -m scripts.scan_zero_hardcoding
    python -m scripts.scan_zero_hardcoding --strict
"""

from __future__ import annotations

import argparse
import sys

from provisioning.scanner import scan_repository


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Scan frontend/backend source for hardcoded operational secrets."
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Exit with code 1 when any finding is reported",
    )
    args = parser.parse_args()

    findings = scan_repository()
    if not findings:
        print("Zero-hardcoding scan passed — no suspicious literals found.")
        return

    print(f"Zero-hardcoding scan found {len(findings)} issue(s):\n")
    for finding in findings:
        print(f"  {finding.path}:{finding.line} [{finding.label}]")
        print(f"    {finding.snippet}\n")

    if args.strict:
        sys.exit(1)


if __name__ == "__main__":
    main()
