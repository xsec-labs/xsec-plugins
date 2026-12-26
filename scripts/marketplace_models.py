"""Shared constants, schemas, and canonical ID helpers for the plugin marketplace."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path, PurePosixPath
import re
from typing import Mapping, Sequence

MARKETPLACE_REPOSITORY = "xsec-labs/xsec-plugins"
MARKETPLACE_INDEX_RELATIVE = PurePosixPath(".agents/plugins/marketplace.json")
REGISTRY_RELATIVE = PurePosixPath(".xsec-factory/official-registry.json")
CATALOG_DIR_NAME = "catalog"
MARKET_META_DIR = ".xsec-market"
RELEASES_FILENAME = "releases.json"
MANIFEST_FILENAME = "plugin.json"
RELEASE_SCHEMA_VERSION = 2
RELEASE_MANIFEST_SCHEMA_VERSION = 1

MAX_PACKAGE_ARCHIVE_BYTES = 100 * 1024 * 1024
MAX_MANIFEST_BYTES = 2 * 1024 * 1024
DEFAULT_MAX_ARCHIVE_ENTRIES = 10_000
DEFAULT_MAX_UNPACKED_BYTES = 128 * 1024 * 1024
SHA256_CHUNK_BYTES = 64 * 1024
SHA256_PREFIX_LENGTH = 16
ZIP_FIXED_TIMESTAMP = (2024, 1, 1, 0, 0, 0)
ZIP_CREATE_SYSTEM_UNIX = 3
EXECUTABLE_FILE_MODE = 0o100755
REGULAR_FILE_MODE = 0o100644

GITHUB_RELEASE_URL_PREFIX = f"https://github.com/{MARKETPLACE_REPOSITORY}/releases/download/"

PLUGIN_ID_PATTERN = re.compile(r"^[a-z0-9](?:[a-z0-9.-]{0,62}[a-z0-9])?$")
SHA256_PATTERN = re.compile(r"^[0-9a-f]{64}$")
GIT_SHA_PATTERN = re.compile(r"^[0-9a-f]{40}$")
RELEASE_ID_PATTERN = re.compile(r"^sha256-[0-9a-f]{64}$")
SAFE_COMPONENT_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._+-]{0,254}$")
SEMVER_PATTERN = re.compile(
    r"^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)"
    r"(?:-([0-9A-Za-z.-]+))?(?:\+([0-9A-Za-z.-]+))?$"
)
REPO_PATTERN = re.compile(r"^xsec-labs/[A-Za-z0-9][A-Za-z0-9._-]{0,99}$")
WINDOWS_RESERVED_NAMES = frozenset(
    {"CON", "PRN", "AUX", "NUL"}
    | {f"COM{i}" for i in range(1, 10)}
    | {f"LPT{i}" for i in range(1, 10)}
)
WINDOWS_FORBIDDEN_CHARS = set('<>:"|?*\\')

RUNTIME_EXCLUDED_TOP_DIRS = frozenset({
    ".git",
    ".github",
    ".xsec-build",
    ".xsec-factory",
    ".xsec-factory-tools",
    ".xsec-market",
    "__pycache__",
    "crates",
    "dist",
    "docs",
    "frontend-src",
    "node_modules",
    "patches",
    "scripts",
    "sidecar",
    "src",
    "target",
    "test",
    "testdata",
    "tests",
    "third_party",
})
RUNTIME_EXCLUDED_TOP_FILES = frozenset({
    ".DS_Store",
    ".gitattributes",
    ".gitignore",
    ".npmrc",
    "Cargo.lock",
    "Cargo.toml",
    "OFFICIAL_PLUGIN_BRIDGE.md",
    "README.md",
    "package-lock.json",
    "package.json",
    "pnpm-lock.yaml",
    "requirements-build.lock",
    "requirements-runtime.lock",
    "tsconfig.json",
})
RUNTIME_EXCLUDED_ANY_PARTS = frozenset({"__pycache__", ".DS_Store", ".git", "node_modules"})


def stable_json(value: object) -> bytes:
    """Serialize human-readable JSON with trailing newline."""

    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def canonical_json(value: object) -> bytes:
    """Serialize deterministic compact JSON with sorted keys and trailing newline."""

    return (json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n").encode("utf-8")


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        while chunk := handle.read(SHA256_CHUNK_BYTES):
            digest.update(chunk)
    return digest.hexdigest()


def validate_plugin_id(value: object, *, label: str = "pluginId") -> str:
    if not isinstance(value, str) or not PLUGIN_ID_PATTERN.fullmatch(value):
        raise ValueError(f"{label} is not a valid plugin identifier: {value!r}")
    return value


def validate_sha256(value: object, *, label: str = "sha256") -> str:
    if not isinstance(value, str) or not SHA256_PATTERN.fullmatch(value):
        raise ValueError(f"{label} must be a lowercase 64-hex SHA-256")
    return value


def validate_git_sha(value: object, *, label: str = "sourceSha") -> str:
    if not isinstance(value, str) or not GIT_SHA_PATTERN.fullmatch(value):
        raise ValueError(f"{label} must be a lowercase 40-hex Git SHA")
    return value


def validate_safe_component(value: object, *, label: str) -> str:
    if not isinstance(value, str) or not SAFE_COMPONENT_PATTERN.fullmatch(value):
        raise ValueError(f"{label} contains unsafe path characters: {value!r}")
    if value in {".", ".."}:
        raise ValueError(f"{label} must not be a dot segment")
    return value


def parse_semver(value: object, *, label: str = "version") -> tuple[int, int, int, tuple[tuple[int, object], ...]]:
    """Parse SemVer into a comparable tuple where stable sorts after prerelease."""

    if not isinstance(value, str):
        raise ValueError(f"{label} must be a SemVer string")
    match = SEMVER_PATTERN.fullmatch(value)
    if match is None:
        raise ValueError(f"{label} is not valid SemVer: {value!r}")
    prerelease = match.group(4)
    if prerelease is None:
        pre_key: tuple[tuple[int, object], ...] = ((2, 0),)
    else:
        pre_key = tuple(
            (0, int(part)) if part.isdecimal() else (1, part)
            for part in prerelease.split(".")
        )
    return int(match.group(1)), int(match.group(2)), int(match.group(3)), pre_key


def require_engines(value: object, *, label: str) -> dict[str, str]:
    if not isinstance(value, dict) or set(value) != {"xsec", "pluginApi"}:
        raise ValueError(f"{label}.engines must contain exactly xsec and pluginApi")
    xsec = value.get("xsec")
    plugin_api = value.get("pluginApi")
    if not isinstance(xsec, str) or not xsec.strip() or not isinstance(plugin_api, str) or not plugin_api.strip():
        raise ValueError(f"{label}.engines values must be non-empty strings")
    return {"xsec": xsec, "pluginApi": plugin_api}


def canonical_release_id(
    *,
    version: str,
    engines: Mapping[str, str],
    artifacts: Sequence[Mapping[str, object]],
    provenance: Mapping[str, object] | None = None,
) -> str:
    """Compute canonical releaseId matching Desktop's marketplace/release.go."""

    normalized_artifacts = sorted(
        (
            {
                "arch": str(item["arch"]),
                "os": str(item["os"]),
                "sha256": str(item["sha256"]),
            }
            for item in artifacts
        ),
        key=lambda item: (item["os"], item["arch"], item["sha256"]),
    )
    descriptor: dict[str, object] = {
        "artifacts": normalized_artifacts,
        "engines": {"pluginApi": engines["pluginApi"], "xsec": engines["xsec"]},
        "version": version,
    }
    if provenance is not None:
        descriptor["nativeSidecarProvenance"] = provenance
    return f"sha256-{sha256_bytes(canonical_json(descriptor))}"


def release_tag_for(*, plugin_id: str, version: str) -> str:
    validate_plugin_id(plugin_id)
    parse_semver(version)
    return validate_safe_component(f"{plugin_id}-v{version}", label="releaseTag")


def github_release_asset_url(*, tag: str, filename: str) -> str:
    clean_tag = validate_safe_component(tag, label="releaseTag")
    clean_name = validate_safe_component(filename, label="artifactFilename")
    return f"{GITHUB_RELEASE_URL_PREFIX}{clean_tag}/{clean_name}"


def validate_github_release_asset_url(url: object) -> tuple[str, str]:
    """Validate an immutable xsec-plugins GitHub Release asset URL."""

    if not isinstance(url, str) or not url.startswith(GITHUB_RELEASE_URL_PREFIX):
        raise ValueError(f"artifact URL must start with {GITHUB_RELEASE_URL_PREFIX}: {url!r}")
    if "?" in url or "#" in url or "%" in url or "\\" in url:
        raise ValueError(f"artifact URL must not contain query, fragment, or escapes: {url!r}")
    remainder = url.removeprefix(GITHUB_RELEASE_URL_PREFIX)
    parts = remainder.split("/")
    if len(parts) != 2:
        raise ValueError(f"artifact URL must match <tag>/<asset>: {url!r}")
    return (
        validate_safe_component(parts[0], label="releaseTag"),
        validate_safe_component(parts[1], label="artifactFilename"),
    )


def validate_portable_relative_path(relative: str) -> PurePosixPath:
    """Reject traversal, absolute paths, and Windows-incompatible names."""

    if not relative or "\\" in relative or relative.startswith("/"):
        raise ValueError(f"invalid relative path: {relative!r}")
    parsed = PurePosixPath(relative)
    if parsed.is_absolute() or ".." in parsed.parts or "." in parsed.parts or parsed.as_posix() != relative:
        raise ValueError(f"non-canonical relative path: {relative!r}")
    for part in parsed.parts:
        if any(ord(ch) < 32 or ch in WINDOWS_FORBIDDEN_CHARS for ch in part):
            raise ValueError(f"path contains Windows-forbidden character: {relative!r}")
        if part.endswith((" ", ".")) or part.split(".", 1)[0].upper() in WINDOWS_RESERVED_NAMES:
            raise ValueError(f"path uses Windows-reserved name: {relative!r}")
    return parsed


def is_runtime_excluded_path(relative: PurePosixPath) -> bool:
    """Return True when a repository path is dev/test/source-only and excluded from runtime packages."""

    parts = relative.parts
    if not parts:
        return True
    if any(part in RUNTIME_EXCLUDED_ANY_PARTS for part in parts):
        return True
    if len(parts) == 1 and parts[0] in RUNTIME_EXCLUDED_TOP_FILES:
        return True
    if parts[0] in RUNTIME_EXCLUDED_TOP_DIRS:
        return True
    return False
