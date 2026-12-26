"""Strict ZIP package safety and manifest verification for .xsec-plugin archives."""

from __future__ import annotations

import json
from pathlib import Path, PurePosixPath
import stat
from typing import Mapping
import zipfile

from marketplace_models import (
    DEFAULT_MAX_ARCHIVE_ENTRIES,
    DEFAULT_MAX_UNPACKED_BYTES,
    MANIFEST_FILENAME,
    MAX_MANIFEST_BYTES,
    MAX_PACKAGE_ARCHIVE_BYTES,
    parse_semver,
    require_engines,
    sha256_bytes,
    validate_plugin_id,
    validate_portable_relative_path,
)
from native_sidecars import (
    RECIPES,
    NativeSidecarRecipe,
    NativeTarget,
    archive_path_for,
    declares_native_sidecar_contract,
    packed_runtime_directory,
    validate_native_archive,
)

ALLOWED_COMPRESSION_METHODS = frozenset({zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED})
DISALLOWED_MODE_BITS = stat.S_ISUID | stat.S_ISGID | stat.S_ISVTX


def inspect_archive(
    archive_path: Path,
    *,
    plugin_id: str,
    version: str,
    os_name: str,
    arch: str,
    expected_binary_sha256: str | None = None,
    expected_runtime_manifest_sha256: str | None = None,
) -> dict[str, object]:
    """Verify archive safety, manifest identity, and native binary/runtime integrity."""

    validate_plugin_id(plugin_id)
    parse_semver(version)
    recipe = RECIPES.get(plugin_id)
    _require_archive_file_limits(archive_path)
    with zipfile.ZipFile(archive_path, "r") as archive:
        members = _collect_safe_members(archive, recipe=recipe)
        manifest = _validate_manifest_member(archive, members, plugin_id=plugin_id, version=version)
        _validate_platform_contract(
            archive,
            members,
            manifest=manifest,
            plugin_id=plugin_id,
            os_name=os_name,
            arch=arch,
            expected_binary_sha256=expected_binary_sha256,
            expected_runtime_manifest_sha256=expected_runtime_manifest_sha256,
        )
    return manifest


def _require_archive_file_limits(archive_path: Path) -> None:
    metadata = archive_path.lstat()
    if stat.S_ISLNK(metadata.st_mode) or not stat.S_ISREG(metadata.st_mode):
        raise ValueError(f"archive must be a regular file: {archive_path}")
    if metadata.st_size <= 0 or metadata.st_size > MAX_PACKAGE_ARCHIVE_BYTES:
        raise ValueError(f"archive size out of bounds ({metadata.st_size} bytes): {archive_path}")


def _collect_safe_members(
    archive: zipfile.ZipFile, *, recipe: NativeSidecarRecipe | None
) -> dict[str, zipfile.ZipInfo]:
    max_entries = recipe.max_package_entries if recipe is not None else DEFAULT_MAX_ARCHIVE_ENTRIES
    max_total = recipe.max_package_total_bytes if recipe is not None else DEFAULT_MAX_UNPACKED_BYTES
    max_file = recipe.max_package_file_bytes if recipe is not None else DEFAULT_MAX_UNPACKED_BYTES
    members: dict[str, zipfile.ZipInfo] = {}
    casefold_seen: set[str] = set()
    total_size = 0
    for info in archive.infolist():
        name = _validate_member_entry(info, max_file=max_file)
        if name is None:
            continue
        folded = name.casefold()
        if name in members or folded in casefold_seen:
            raise ValueError(f"archive contains duplicate or case-colliding path: {name}")
        members[name] = info
        casefold_seen.add(folded)
        total_size += info.file_size
        if len(members) > max_entries:
            raise ValueError(f"archive exceeds max entry count ({max_entries})")
        if total_size > max_total:
            raise ValueError(f"archive exceeds max unpacked size ({max_total} bytes)")
    return members


def _validate_member_entry(info: zipfile.ZipInfo, *, max_file: int) -> str | None:
    if info.compress_type not in ALLOWED_COMPRESSION_METHODS:
        raise ValueError(f"archive member uses unsupported compression: {info.filename}")
    mode = info.external_attr >> 16
    if stat.S_ISLNK(mode):
        raise ValueError(f"archive must not contain symlinks: {info.filename}")
    if mode & DISALLOWED_MODE_BITS:
        raise ValueError(f"archive member has setuid/setgid/sticky bit: {info.filename}")
    if info.is_dir():
        cleaned = info.filename.rstrip("/")
        if cleaned:
            validate_portable_relative_path(cleaned)
        return None
    if stat.S_IFMT(mode) not in {0, stat.S_IFREG}:
        raise ValueError(f"archive member is not a regular file: {info.filename}")
    if info.file_size > max_file:
        raise ValueError(f"archive member exceeds size limit: {info.filename}")
    return validate_portable_relative_path(info.filename).as_posix()


def _validate_manifest_member(
    archive: zipfile.ZipFile,
    members: Mapping[str, zipfile.ZipInfo],
    *,
    plugin_id: str,
    version: str,
) -> dict[str, object]:
    info = members.get(MANIFEST_FILENAME)
    if info is None or info.file_size > MAX_MANIFEST_BYTES:
        raise ValueError(f"archive is missing valid {MANIFEST_FILENAME}")
    try:
        manifest = json.loads(archive.read(info).decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise ValueError(f"invalid {MANIFEST_FILENAME} in archive: {error}") from error
    if not isinstance(manifest, dict):
        raise ValueError(f"{MANIFEST_FILENAME} must be a JSON object")
    if manifest.get("name") != plugin_id or manifest.get("version") != version:
        raise ValueError(f"{MANIFEST_FILENAME} identity mismatch for {plugin_id}@{version}")
    _validate_desktop_extension(manifest, members, plugin_id=plugin_id)
    _validate_codex_manifest_if_present(archive, members, plugin_id=plugin_id, version=version)
    return manifest


def _validate_desktop_extension(
    manifest: Mapping[str, object],
    members: Mapping[str, zipfile.ZipInfo],
    *,
    plugin_id: str,
) -> None:
    extensions = manifest.get("extensions")
    desktop = extensions.get("com.xsec.desktop") if isinstance(extensions, dict) else None
    if not isinstance(desktop, dict):
        raise ValueError(f"{plugin_id} plugin.json is missing extensions['com.xsec.desktop']")
    require_engines(desktop.get("engines"), label=plugin_id)
    entrypoints = desktop.get("entrypoints")
    frontend = entrypoints.get("frontend") if isinstance(entrypoints, dict) else None
    if not isinstance(frontend, str) or not frontend.startswith("./"):
        raise ValueError(f"{plugin_id} plugin.json must declare a relative frontend entrypoint")
    frontend_rel = validate_portable_relative_path(frontend.removeprefix("./")).as_posix()
    if frontend_rel not in members:
        raise ValueError(f"{plugin_id} archive is missing frontend entrypoint {frontend_rel}")


def _validate_codex_manifest_if_present(
    archive: zipfile.ZipFile,
    members: Mapping[str, zipfile.ZipInfo],
    *,
    plugin_id: str,
    version: str,
) -> None:
    codex_info = members.get(".codex-plugin/plugin.json")
    if codex_info is None:
        return
    if codex_info.file_size > MAX_MANIFEST_BYTES:
        raise ValueError(f"{plugin_id} .codex-plugin/plugin.json exceeds limit")
    codex = json.loads(archive.read(codex_info).decode("utf-8"))
    if not isinstance(codex, dict) or codex.get("name") != plugin_id or codex.get("version") != version:
        raise ValueError(f"{plugin_id} .codex-plugin/plugin.json mismatch")


def _validate_platform_contract(
    archive: zipfile.ZipFile,
    members: Mapping[str, zipfile.ZipInfo],
    *,
    manifest: Mapping[str, object],
    plugin_id: str,
    os_name: str,
    arch: str,
    expected_binary_sha256: str | None,
    expected_runtime_manifest_sha256: str | None,
) -> None:
    is_native = declares_native_sidecar_contract(manifest)
    if not is_native:
        if os_name != "any" or arch != "any":
            raise ValueError(f"non-native plugin {plugin_id} must publish any/any artifact")
        if "mcp.json" in members:
            raise ValueError(f"non-native plugin {plugin_id} must not bundle mcp.json")
        return
    recipe = RECIPES.get(plugin_id)
    if recipe is None:
        raise ValueError(f"native plugin {plugin_id} is not in allowlist")
    target = _resolve_target(recipe, os_name=os_name, arch=arch)
    mcp_info = members.get("mcp.json")
    mcp_bytes = archive.read(mcp_info) if mcp_info is not None else None
    runtime_manifest, runtime_digests = _read_runtime_payload(archive, members, recipe=recipe)
    validate_native_archive(
        plugin_id,
        members,
        mcp_bytes,
        os_name,
        arch,
        runtime_manifest,
        runtime_digests,
    )
    _verify_native_digests(
        archive,
        members,
        recipe=recipe,
        target=target,
        runtime_manifest=runtime_manifest,
        expected_binary_sha256=expected_binary_sha256,
        expected_runtime_manifest_sha256=expected_runtime_manifest_sha256,
    )


def _resolve_target(recipe: NativeSidecarRecipe, *, os_name: str, arch: str) -> NativeTarget:
    for target in recipe.targets:
        if target.os_name == os_name and target.arch == arch:
            return target
    raise ValueError(f"{recipe.plugin_id} has unsupported native target {os_name}/{arch}")


def _read_runtime_payload(
    archive: zipfile.ZipFile,
    members: Mapping[str, zipfile.ZipInfo],
    *,
    recipe: NativeSidecarRecipe,
) -> tuple[bytes | None, dict[str, str]]:
    if not recipe.requires_packed_runtime:
        return None, {}
    prefix = f"{packed_runtime_directory(recipe).as_posix()}/"
    manifest_key = f"{prefix}manifest.json"
    manifest_info = members.get(manifest_key)
    manifest_bytes = archive.read(manifest_info) if manifest_info is not None else None
    digests = {
        name: sha256_bytes(archive.read(info))
        for name, info in members.items()
        if name.startswith(prefix) and name != manifest_key
    }
    return manifest_bytes, digests


def _verify_native_digests(
    archive: zipfile.ZipFile,
    members: Mapping[str, zipfile.ZipInfo],
    *,
    recipe: NativeSidecarRecipe,
    target: NativeTarget,
    runtime_manifest: bytes | None,
    expected_binary_sha256: str | None,
    expected_runtime_manifest_sha256: str | None,
) -> None:
    if expected_binary_sha256 is not None:
        entry = archive_path_for(recipe, target).as_posix()
        actual_binary = sha256_bytes(archive.read(members[entry]))
        if actual_binary != expected_binary_sha256:
            raise ValueError(f"{recipe.plugin_id} binary digest mismatch for {entry}")
    if expected_runtime_manifest_sha256 is not None:
        if runtime_manifest is None or sha256_bytes(runtime_manifest) != expected_runtime_manifest_sha256:
            raise ValueError(f"{recipe.plugin_id} runtime manifest digest mismatch")
