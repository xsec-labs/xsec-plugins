#!/usr/bin/env python3
"""Fast marketplace catalog and index validator (< 2s, no archive scanning)."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Mapping

from marketplace_models import (
    CATALOG_DIR_NAME,
    MANIFEST_FILENAME,
    MARKET_META_DIR,
    MARKETPLACE_INDEX_RELATIVE,
    REGISTRY_RELATIVE,
    RELEASE_ID_PATTERN,
    RELEASE_SCHEMA_VERSION,
    RELEASES_FILENAME,
    REPO_PATTERN,
    canonical_release_id,
    parse_semver,
    require_engines,
    validate_github_release_asset_url,
    validate_plugin_id,
    validate_sha256,
)
from native_sidecars import RECIPES, targets_for_provenance_version, validate_provenance

ALLOWED_INSTALL_POLICIES = frozenset({"INSTALLED_BY_DEFAULT", "AVAILABLE"})
ALLOWED_AUTH_POLICIES = frozenset({"ON_INSTALL", "ON_USE"})
# Desktop shows these as 安全测试, 操作工具 and 项目与会话; any other value lands in 其他.
ALLOWED_CATEGORIES = frozenset({"Security", "Tools", "Project"})
# Copied from the registry entry into marketplace.json by ingest_release.py.
LISTING_FIELDS = ("category", "displayNameEn", "descriptionZh")


def validate_catalog(root: Path) -> dict[str, int]:
    """Validate official registry, discovery index, and every plugin catalog entry."""

    registry = _load_json_regular(root / REGISTRY_RELATIVE)
    active_registry = _validate_registry(registry)
    marketplace = _load_json_regular(root / MARKETPLACE_INDEX_RELATIVE)
    marketplace_entries = _validate_marketplace(root, marketplace, active_registry=active_registry)
    total_releases = 0
    for plugin_id, entry in marketplace_entries.items():
        plugin_dir = root / entry["source"]["path"].removeprefix("./")
        _validate_plugin_manifest(plugin_dir / MANIFEST_FILENAME, plugin_id=plugin_id)
        releases_doc = _load_json_regular(plugin_dir / MARKET_META_DIR / RELEASES_FILENAME)
        total_releases += _validate_releases_doc(releases_doc, plugin_id=plugin_id)
    return {"plugins": len(marketplace_entries), "releases": total_releases}


def _load_json_regular(path: Path) -> dict[str, object]:
    if not path.is_file() or path.is_symlink():
        raise ValueError(f"required JSON file is missing or symlink: {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"JSON document must be an object: {path}")
    return data


def _validate_registry(registry: Mapping[str, object]) -> dict[str, dict[str, object]]:
    plugins = registry.get("plugins")
    if registry.get("schemaVersion") != 2 or not isinstance(plugins, list) or not plugins:
        raise ValueError("official-registry.json must be schemaVersion 2 with non-empty plugins")
    active: dict[str, dict[str, object]] = {}
    seen: set[str] = set()
    for entry in plugins:
        if not isinstance(entry, dict):
            raise ValueError("official-registry.json entry must be an object")
        plugin_id = validate_plugin_id(entry.get("pluginId"))
        if plugin_id in seen:
            raise ValueError(f"duplicate pluginId in official-registry.json: {plugin_id}")
        seen.add(plugin_id)
        source = entry.get("source")
        repo = source.get("repository") if isinstance(source, dict) else None
        if not isinstance(repo, str) or not REPO_PATTERN.fullmatch(repo):
            raise ValueError(f"invalid source repository for {plugin_id}: {repo!r}")
        if entry.get("status") == "active":
            _validate_listing(entry, plugin_id=plugin_id)
            active[plugin_id] = entry
    return active


def _validate_listing(entry: Mapping[str, object], *, plugin_id: str) -> None:
    if entry.get("category") not in ALLOWED_CATEGORIES:
        raise ValueError(f"category for {plugin_id} must be one of {sorted(ALLOWED_CATEGORIES)}")
    for field in ("displayNameEn", "descriptionZh"):
        value = entry.get(field)
        if not isinstance(value, str) or not value.strip():
            raise ValueError(f"official-registry.json {field} is missing for {plugin_id}")


def _validate_marketplace(
    root: Path, marketplace: Mapping[str, object], *, active_registry: Mapping[str, dict[str, object]]
) -> dict[str, dict[str, object]]:
    if marketplace.get("name") != "xsec-official":
        raise ValueError("marketplace.json name must be xsec-official")
    plugins = marketplace.get("plugins")
    if not isinstance(plugins, list) or not plugins:
        raise ValueError("marketplace.json must contain a non-empty plugins array")
    entries: dict[str, dict[str, object]] = {}
    for entry in plugins:
        plugin_id = _validate_marketplace_entry(entry, active_registry=active_registry)
        if plugin_id in entries:
            raise ValueError(f"duplicate plugin in marketplace.json: {plugin_id}")
        entries[plugin_id] = entry
    expected_published = {
        plugin_id
        for plugin_id in active_registry
        if (root / CATALOG_DIR_NAME / plugin_id).exists()
    }
    missing = sorted(expected_published - set(entries))
    if missing:
        raise ValueError(f"active registry plugins missing from marketplace.json: {missing}")
    return entries


def _validate_marketplace_entry(
    entry: object, *, active_registry: Mapping[str, dict[str, object]]
) -> str:
    if not isinstance(entry, dict):
        raise ValueError("marketplace.json entry must be an object")
    plugin_id = validate_plugin_id(entry.get("name"))
    reg = active_registry.get(plugin_id)
    if reg is None:
        raise ValueError(f"marketplace.json contains unregistered or inactive plugin: {plugin_id}")
    expected_path = f"./{CATALOG_DIR_NAME}/{plugin_id}"
    if entry.get("source") != {"source": "local", "path": expected_path}:
        raise ValueError(f"marketplace.json source path for {plugin_id} must be {expected_path}")
    policy = entry.get("policy")
    if (
        not isinstance(policy, dict)
        or policy.get("installation") not in ALLOWED_INSTALL_POLICIES
        or policy.get("authentication") not in ALLOWED_AUTH_POLICIES
        or policy != reg.get("policy")
    ):
        raise ValueError(f"marketplace.json policy mismatch for {plugin_id}")
    if any(entry.get(field) != reg.get(field) for field in LISTING_FIELDS):
        raise ValueError(f"marketplace.json metadata mismatch for {plugin_id}")
    return plugin_id


def _validate_plugin_manifest(path: Path, *, plugin_id: str) -> None:
    manifest = _load_json_regular(path)
    if manifest.get("name") != plugin_id:
        raise ValueError(f"catalog plugin.json name mismatch for {plugin_id}")
    parse_semver(manifest.get("version"), label=f"{plugin_id}.version")
    extensions = manifest.get("extensions")
    desktop = extensions.get("com.xsec.desktop") if isinstance(extensions, dict) else None
    if not isinstance(desktop, dict):
        raise ValueError(f"catalog plugin.json missing desktop extension for {plugin_id}")
    require_engines(desktop.get("engines"), label=plugin_id)


def _validate_releases_doc(doc: Mapping[str, object], *, plugin_id: str) -> int:
    if doc.get("schemaVersion") != RELEASE_SCHEMA_VERSION or doc.get("pluginId") != plugin_id:
        raise ValueError(f"invalid releases.json header for {plugin_id}")
    releases = doc.get("releases")
    if not isinstance(releases, list) or not releases:
        raise ValueError(f"releases.json must have at least one release for {plugin_id}")
    release_ids: set[str] = set()
    versions: set[str] = set()
    for item in releases:
        rel_id, ver = _validate_release_item(item, plugin_id=plugin_id)
        if rel_id in release_ids or ver in versions:
            raise ValueError(f"duplicate version or releaseId in {plugin_id}: {ver}")
        release_ids.add(rel_id)
        versions.add(ver)
    _validate_channels(doc.get("channels"), release_ids=release_ids, plugin_id=plugin_id)
    return len(releases)


def _validate_release_item(item: object, *, plugin_id: str) -> tuple[str, str]:
    allowed_keys = {"releaseId", "version", "engines", "artifacts", "nativeSidecarProvenance"}
    if not isinstance(item, dict) or not {"releaseId", "version", "engines", "artifacts"} <= set(item):
        raise ValueError(f"malformed release record in {plugin_id}")
    if set(item) - allowed_keys:
        raise ValueError(f"unexpected keys in release record for {plugin_id}")
    version = str(item["version"])
    parse_semver(version, label=f"{plugin_id}.version")
    engines = require_engines(item["engines"], label=f"{plugin_id}@{version}")
    artifacts = _validate_artifacts(item["artifacts"], plugin_id=plugin_id)
    provenance = _validate_optional_provenance(item.get("nativeSidecarProvenance"), plugin_id=plugin_id, artifacts=artifacts)
    rel_id = str(item["releaseId"])
    if not RELEASE_ID_PATTERN.fullmatch(rel_id):
        raise ValueError(f"invalid releaseId format in {plugin_id}: {rel_id}")
    expected_id = canonical_release_id(version=version, engines=engines, artifacts=artifacts, provenance=provenance)
    if rel_id != expected_id:
        raise ValueError(f"canonical releaseId mismatch for {plugin_id}@{version}: expected {expected_id}, got {rel_id}")
    return rel_id, version


def _validate_artifacts(value: object, *, plugin_id: str) -> list[dict[str, object]]:
    if not isinstance(value, list) or not value:
        raise ValueError(f"{plugin_id} release must have artifacts")
    seen_targets: set[tuple[str, str]] = set()
    validated: list[dict[str, object]] = []
    for artifact in value:
        if not isinstance(artifact, dict) or not {"os", "arch", "url", "sha256"} <= set(artifact):
            raise ValueError(f"{plugin_id} artifact entry is malformed")
        key = (str(artifact["os"]), str(artifact["arch"]))
        if not key[0] or not key[1] or key in seen_targets:
            raise ValueError(f"{plugin_id} has invalid or duplicate artifact target {key}")
        seen_targets.add(key)
        validate_sha256(artifact["sha256"], label=f"{plugin_id}.sha256")
        validate_github_release_asset_url(artifact["url"])
        validated.append(artifact)
    return validated


def _validate_optional_provenance(
    raw: object, *, plugin_id: str, artifacts: list[dict[str, object]]
) -> dict[str, object] | None:
    if raw is None:
        return None
    recipe = RECIPES.get(plugin_id)
    if recipe is None:
        raise ValueError(f"non-native plugin {plugin_id} cannot declare nativeSidecarProvenance")
    normalized = validate_provenance(recipe, raw)
    expected = {(t.os_name, t.arch) for t in targets_for_provenance_version(recipe, normalized.get("targetMatrixVersion"))}
    actual = {(str(a["os"]), str(a["arch"])) for a in artifacts}
    if actual != expected:
        raise ValueError(f"{plugin_id} artifacts {sorted(actual)} do not match provenance targets {sorted(expected)}")
    return normalized


def _validate_channels(channels: object, *, release_ids: set[str], plugin_id: str) -> None:
    if not isinstance(channels, dict) or not isinstance(channels.get("beta"), dict):
        raise ValueError(f"{plugin_id} releases.json must declare channels.beta")
    beta_id = channels["beta"].get("releaseId")
    if beta_id not in release_ids:
        raise ValueError(f"{plugin_id} channels.beta references unknown releaseId {beta_id!r}")
    stable = channels.get("stable")
    if stable is not None and (not isinstance(stable, dict) or stable.get("releaseId") not in release_ids):
        raise ValueError(f"{plugin_id} channels.stable references unknown releaseId")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path("."))
    args = parser.parse_args()
    summary = validate_catalog(args.root)
    print(json.dumps(summary))


if __name__ == "__main__":
    main()
