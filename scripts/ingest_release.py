#!/usr/bin/env python3
"""Ingest a verified plugin release bundle into the center marketplace index."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Mapping
import zipfile

from archive_safety import inspect_archive
from marketplace_models import (
    CATALOG_DIR_NAME,
    MANIFEST_FILENAME,
    MARKET_META_DIR,
    MARKETPLACE_INDEX_RELATIVE,
    REGISTRY_RELATIVE,
    RELEASE_MANIFEST_SCHEMA_VERSION,
    RELEASE_SCHEMA_VERSION,
    RELEASES_FILENAME,
    canonical_release_id,
    github_release_asset_url,
    parse_semver,
    release_tag_for,
    require_engines,
    sha256_file,
    stable_json,
    validate_git_sha,
    validate_plugin_id,
    validate_safe_component,
    validate_sha256,
)
from native_sidecars import NATIVE_SIDECAR_TARGET_MATRIX_VERSION, RECIPES, validate_provenance


def ingest_release(
    root: Path,
    *,
    plugin_id: str,
    manifest_path: Path,
    artifacts_dir: Path,
    expected_source_sha: str | None = None,
) -> dict[str, object]:
    """Validate bundle, update catalog/<id> JSON files and marketplace.json."""

    validate_plugin_id(plugin_id)
    registry_entry = _require_active_registry_entry(root, plugin_id=plugin_id)
    bundle = _load_release_manifest(manifest_path, plugin_id=plugin_id, expected_repo=registry_entry["source"]["repository"])
    if expected_source_sha is not None and bundle["source"]["sha"] != validate_git_sha(expected_source_sha):
        raise ValueError("release-manifest source SHA does not match expected commit")
    version = str(bundle["version"])
    tag = release_tag_for(plugin_id=plugin_id, version=version)
    plugin_manifest_bytes, artifacts = _verify_bundle_artifacts(
        bundle,
        artifacts_dir=artifacts_dir,
        plugin_id=plugin_id,
        version=version,
        tag=tag,
    )
    release_record = _build_release_record(bundle, artifacts=artifacts)
    catalog_dir = root / CATALOG_DIR_NAME / plugin_id
    releases_path = catalog_dir / MARKET_META_DIR / RELEASES_FILENAME
    releases_doc = _append_release_record(releases_path, plugin_id=plugin_id, record=release_record)
    catalog_dir.mkdir(parents=True, exist_ok=True)
    (catalog_dir / MANIFEST_FILENAME).write_bytes(plugin_manifest_bytes)
    releases_path.parent.mkdir(parents=True, exist_ok=True)
    releases_path.write_bytes(stable_json(releases_doc))
    _sync_marketplace_entry(root, registry_entry=registry_entry)
    return {"pluginId": plugin_id, "version": version, "releaseId": release_record["releaseId"], "tag": tag}


def _require_active_registry_entry(root: Path, *, plugin_id: str) -> dict[str, object]:
    registry = json.loads((root / REGISTRY_RELATIVE).read_text(encoding="utf-8"))
    for entry in registry.get("plugins", []):
        if isinstance(entry, dict) and entry.get("pluginId") == plugin_id:
            if entry.get("status") != "active":
                raise ValueError(f"plugin {plugin_id} is not active in official-registry.json")
            return entry
    raise ValueError(f"plugin {plugin_id} is not registered in official-registry.json")


def _load_release_manifest(manifest_path: Path, *, plugin_id: str, expected_repo: str) -> dict[str, object]:
    bundle = json.loads(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(bundle, dict) or bundle.get("schemaVersion") != RELEASE_MANIFEST_SCHEMA_VERSION:
        raise ValueError("unsupported release-manifest schemaVersion")
    if bundle.get("pluginId") != plugin_id:
        raise ValueError(f"release-manifest pluginId mismatch: {bundle.get('pluginId')!r}")
    parse_semver(bundle.get("version"), label=f"{plugin_id}.version")
    require_engines(bundle.get("engines"), label=plugin_id)
    source = bundle.get("source")
    if not isinstance(source, dict) or source.get("repository") != expected_repo:
        raise ValueError(f"release-manifest source repository mismatch for {plugin_id}")
    validate_git_sha(source.get("sha"), label="release-manifest.source.sha")
    if not isinstance(bundle.get("artifacts"), list) or not bundle["artifacts"]:
        raise ValueError("release-manifest must list at least one artifact")
    return bundle


def _verify_bundle_artifacts(
    bundle: Mapping[str, object],
    *,
    artifacts_dir: Path,
    plugin_id: str,
    version: str,
    tag: str,
) -> tuple[bytes, list[dict[str, str]]]:
    provenance = _validated_bundle_provenance(bundle, plugin_id=plugin_id)
    target_digests = _provenance_target_map(provenance)
    manifest_bytes: bytes | None = None
    index_artifacts: list[dict[str, str]] = []
    for item in bundle["artifacts"]:
        record, extracted_manifest = _verify_single_artifact(
            item,
            artifacts_dir=artifacts_dir,
            plugin_id=plugin_id,
            version=version,
            tag=tag,
            target_digests=target_digests,
        )
        index_artifacts.append(record)
        if manifest_bytes is None:
            manifest_bytes = extracted_manifest
        elif manifest_bytes != extracted_manifest:
            raise ValueError(f"{plugin_id}@{version} platform archives contain divergent plugin.json")
    if manifest_bytes is None:
        raise ValueError("no artifacts verified")
    return manifest_bytes, index_artifacts


def _validated_bundle_provenance(bundle: Mapping[str, object], *, plugin_id: str) -> dict[str, object] | None:
    raw = bundle.get("nativeSidecarProvenance")
    recipe = RECIPES.get(plugin_id)
    if raw is None:
        if recipe is not None:
            raise ValueError(f"native plugin {plugin_id} must supply nativeSidecarProvenance")
        return None
    if recipe is None:
        raise ValueError(f"non-native plugin {plugin_id} must not supply nativeSidecarProvenance")
    validated = validate_provenance(recipe, raw)
    if validated.get("targetMatrixVersion") != NATIVE_SIDECAR_TARGET_MATRIX_VERSION:
        raise ValueError(f"new releases must use targetMatrixVersion={NATIVE_SIDECAR_TARGET_MATRIX_VERSION}")
    if validated["source"]["revision"] != bundle["source"]["sha"]:
        raise ValueError("nativeSidecarProvenance revision must match release-manifest source.sha")
    return validated


def _provenance_target_map(provenance: Mapping[str, object] | None) -> dict[tuple[str, str], tuple[str, str | None]]:
    if provenance is None:
        return {}
    return {
        (str(item["os"]), str(item["arch"])): (str(item["sha256"]), item.get("runtimeManifestSha256"))
        for item in provenance["targets"]
    }


def _verify_single_artifact(
    item: object,
    *,
    artifacts_dir: Path,
    plugin_id: str,
    version: str,
    tag: str,
    target_digests: Mapping[tuple[str, str], tuple[str, str | None]],
) -> tuple[dict[str, str], bytes]:
    if not isinstance(item, dict):
        raise ValueError("release-manifest artifact entry must be an object")
    os_name, arch = str(item.get("os", "")), str(item.get("arch", ""))
    filename = validate_safe_component(item.get("filename"), label="artifact.filename")
    expected_sha = validate_sha256(item.get("sha256"), label="artifact.sha256")
    archive_path = artifacts_dir / filename
    actual_sha = sha256_file(archive_path)
    if actual_sha != expected_sha:
        raise ValueError(f"artifact SHA-256 mismatch for {filename}: expected {expected_sha}, got {actual_sha}")
    expected_bin, expected_runtime = target_digests.get((os_name, arch), (None, None))
    inspect_archive(
        archive_path,
        plugin_id=plugin_id,
        version=version,
        os_name=os_name,
        arch=arch,
        expected_binary_sha256=expected_bin,
        expected_runtime_manifest_sha256=expected_runtime,
    )
    with zipfile.ZipFile(archive_path, "r") as archive:
        manifest_bytes = archive.read(MANIFEST_FILENAME)
    record = {
        "os": os_name,
        "arch": arch,
        "url": github_release_asset_url(tag=tag, filename=filename),
        "sha256": expected_sha,
    }
    return record, manifest_bytes


def _build_release_record(bundle: Mapping[str, object], *, artifacts: list[dict[str, str]]) -> dict[str, object]:
    version = str(bundle["version"])
    engines = dict(bundle["engines"])
    provenance = bundle.get("nativeSidecarProvenance")
    computed_id = canonical_release_id(version=version, engines=engines, artifacts=artifacts, provenance=provenance)
    if bundle.get("releaseId") != computed_id:
        raise ValueError(f"release-manifest releaseId mismatch: expected {computed_id}")
    record: dict[str, object] = {
        "releaseId": computed_id,
        "version": version,
        "engines": engines,
        "artifacts": artifacts,
    }
    if provenance is not None:
        record["nativeSidecarProvenance"] = provenance
    return record


def _append_release_record(releases_path: Path, *, plugin_id: str, record: dict[str, object]) -> dict[str, object]:
    if releases_path.is_file():
        doc = json.loads(releases_path.read_text(encoding="utf-8"))
    else:
        doc = {
            "schemaVersion": RELEASE_SCHEMA_VERSION,
            "pluginId": plugin_id,
            "releases": [],
            "channels": {"beta": None, "stable": None},
        }
    releases = list(doc.get("releases", []))
    new_version = parse_semver(record["version"])
    for existing in releases:
        if existing.get("version") == record["version"]:
            raise ValueError(f"version {record['version']} is already published for {plugin_id}")
        if existing.get("releaseId") == record["releaseId"]:
            raise ValueError(f"releaseId {record['releaseId']} already exists for {plugin_id}")
        if new_version <= parse_semver(existing.get("version")):
            raise ValueError(
                f"version {record['version']} must be strictly newer than published {existing.get('version')}"
            )
    releases.append(record)
    doc["schemaVersion"] = RELEASE_SCHEMA_VERSION
    doc["pluginId"] = plugin_id
    doc["releases"] = releases
    doc["channels"] = {"beta": {"releaseId": record["releaseId"]}, "stable": None}
    return doc


def _sync_marketplace_entry(root: Path, *, registry_entry: Mapping[str, object]) -> None:
    marketplace_path = root / MARKETPLACE_INDEX_RELATIVE
    marketplace = json.loads(marketplace_path.read_text(encoding="utf-8"))
    plugin_id = str(registry_entry["pluginId"])
    expected_entry = {
        "name": plugin_id,
        "source": {"source": "local", "path": f"./{CATALOG_DIR_NAME}/{plugin_id}"},
        "policy": registry_entry["policy"],
        "category": registry_entry["category"],
        "displayNameEn": registry_entry["displayNameEn"],
        "descriptionZh": registry_entry["descriptionZh"],
    }
    plugins = list(marketplace.get("plugins", []))
    replaced = False
    for index, item in enumerate(plugins):
        if isinstance(item, dict) and item.get("name") == plugin_id:
            plugins[index] = expected_entry
            replaced = True
            break
    if not replaced:
        plugins.append(expected_entry)
    marketplace["plugins"] = plugins
    marketplace_path.write_bytes(stable_json(marketplace))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--plugin-id", required=True)
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--artifacts-dir", type=Path, required=True)
    parser.add_argument("--expected-source-sha")
    args = parser.parse_args()
    result = ingest_release(
        args.root,
        plugin_id=args.plugin_id,
        manifest_path=args.manifest,
        artifacts_dir=args.artifacts_dir,
        expected_source_sha=args.expected_source_sha,
    )
    print(json.dumps(result))


if __name__ == "__main__":
    main()
