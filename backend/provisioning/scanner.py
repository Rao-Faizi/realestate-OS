"""Static scan for hardcoded operational secrets (FTLD 16.3.2)."""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]

SCAN_ROOTS = (
    REPO_ROOT / "backend",
    REPO_ROOT / "frontend" / "app",
    REPO_ROOT / "frontend" / "components",
    REPO_ROOT / "frontend" / "lib",
)

SKIP_DIR_NAMES = {
    ".venv",
    "node_modules",
    ".next",
    "__pycache__",
    ".pytest_cache",
    "provisioning",
}

SKIP_FILE_SUFFIXES = {
    ".example",
    ".template",
    ".schema.json",
    ".map",
    ".nft.json",
}

ALLOWLIST_PATH_FRAGMENTS = (
    "/tests/",
    "/docs/",
    "instance.manifest.example.json",
    ".env.example",
    ".env.local.example",
    "control-plane.firestore.rules",
)

SUSPICIOUS_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    (re.compile(r"AIza[0-9A-Za-z_-]{20,}"), "Firebase web API key"),
    (re.compile(r"(?:sk|pk)_(?:live|test|proj|svcacct|admin)?[A-Za-z0-9_-]{20,}"), "API secret key"),
    (re.compile(r"EAAG[A-Za-z0-9]{20,}"), "Meta Graph API token"),
    (re.compile(r"-----BEGIN (?:RSA )?PRIVATE KEY-----"), "Private key block"),
    (re.compile(r"serviceAccountKey\.json"), "Service account key filename literal"),  # scan-ok
)

# scan-ok: inline comment suppresses a line in tests or fixtures.


@dataclass(frozen=True)
class ScanFinding:
    path: str
    line: int
    label: str
    snippet: str


def _should_scan(path: Path) -> bool:
    rel = path.as_posix()
    if any(fragment in rel for fragment in ALLOWLIST_PATH_FRAGMENTS):
        return False
    if path.name.startswith("serviceAccountKey") and path.suffix == ".json":
        return False
    if path.suffix in SKIP_FILE_SUFFIXES:
        return False
    if path.name.endswith(".example.json"):
        return False
    return path.suffix in {".py", ".ts", ".tsx", ".js", ".jsx", ".json", ".env"}


def iter_source_files() -> list[Path]:
    files: list[Path] = []
    for root in SCAN_ROOTS:
        if not root.exists():
            continue
        for path in root.rglob("*"):
            if not path.is_file():
                continue
            if any(part in SKIP_DIR_NAMES for part in path.parts):
                continue
            if _should_scan(path):
                files.append(path)
    return sorted(files)


def scan_file(path: Path) -> list[ScanFinding]:
    findings: list[ScanFinding] = []
    text = path.read_text(encoding="utf-8", errors="ignore")
    for line_no, line in enumerate(text.splitlines(), start=1):
        if "scan-ok" in line:
            continue
        for pattern, label in SUSPICIOUS_PATTERNS:
            if pattern.search(line):
                findings.append(
                    ScanFinding(
                        path=str(path.relative_to(REPO_ROOT)),
                        line=line_no,
                        label=label,
                        snippet=line.strip()[:120],
                    )
                )
                break
    return findings


def scan_repository() -> list[ScanFinding]:
    findings: list[ScanFinding] = []
    for path in iter_source_files():
        findings.extend(scan_file(path))
    return findings
