"""Instance provisioning pipeline (FTLD Ticket 16).

Parameterizes a new client deployment from a manifest JSON file
without modifying application source code (TAD Section 2.5).
"""

from provisioning.env_renderer import render_instance_env_files
from provisioning.manifest import InstanceManifest, load_manifest
from provisioning.scanner import scan_repository

__all__ = [
    "InstanceManifest",
    "load_manifest",
    "render_instance_env_files",
    "scan_repository",
]
