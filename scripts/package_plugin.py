#!/usr/bin/env python3
"""Deterministic single-plugin packager invoked by reusable plugin release workflows."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Mapping, Sequence

from marketplace_models import (
    MANIFEST_FILENAME,
    RELEASE_MANIFEST_SCHEMA_VERSION,
    REPO_PATTERN,
    canonical_release_id,
    parse_semver,
    require_engines,
    sha256_bytes,
    sha256_file,
    stable_json,
    validate_git_sha,
    validate_plugin_id,
    validate_safe_component,
)
from native_sidecars import (
    NativeSidecarRecipe,
    PackedRuntimeInput,
    packed_runtime_directory,
    packed_runtime_manifest,
    provenance_for_inputs,
    recipe_for_source,
    require_regular_input,
)
from package_staging import (
    collect_runtime_files,
    emit_verified_archive,
    stage_files,
    stage_native_target,
)


def package_plugin(
    source_dir: Path,
    output_dir: Path,
    *,
    plugin_id: str,
    source_repo: str,
    source_sha: str,
    tag: str,
    sidecars: Mapping[str, Path],
    runtimes: Mapping[str, Path],
) -> dict[str, object]:
    """Build deterministic .xsec-plugin archive(s) and release-manifest.json."""

    validate_plugin_id(plugin_id)
    validate_git_sha(source_sha)
    validate_safe_component(tag, label="tag")
    if not REPO_PATTERN.fullmatch(source_repo):
        raise ValueError(f"source_repo must be under xsec-labs/: {source_repo!r}")
    manifest = _read_source_manifest(source_dir, plugin_id=plugin_id)
    version = str(manifest["version"])
    engines = require_engines(manifest["extensions"]["com.xsec.desktop"]["engines"], label=plugin_id)
    recipe = recipe_for_source(plugin_id, source_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    if recipe is None:
        return _package_portable(
            source_dir,
            output_dir,
            plugin_id=plugin_id,
            version=version,
            engines=engines,
            source_repo=source_repo,
            source_sha=source_sha,
            tag=tag,
            sidecars=sidecars,
            runtimes=runtimes,
        )
    return _package_native(
        source_dir,
        output_dir,
        recipe=recipe,
        version=version,
        engines=engines,
        source_repo=source_repo,
        source_sha=source_sha,
        tag=tag,
        sidecars=sidecars,
        runtimes=runtimes,
    )


def _read_source_manifest(source_dir: Path, *, plugin_id: str) -> dict[str, object]:
    path = source_dir / MANIFEST_FILENAME
    if not path.is_file() or path.is_symlink():
        raise ValueError(f"missing regular {MANIFEST_FILENAME} in {source_dir}")
    manifest = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(manifest, dict) or manifest.get("name") != plugin_id:
        raise ValueError(f"plugin.json name does not match {plugin_id}")
    parse_semver(manifest.get("version"), label=f"{plugin_id}.version")
    return manifest


def _package_portable(
    source_dir: Path,
    output_dir: Path,
    *,
    plugin_id: str,
    version: str,
    engines: dict[str, str],
    source_repo: str,
    source_sha: str,
    tag: str,
    sidecars: Mapping[str, Path],
    runtimes: Mapping[str, Path],
) -> dict[str, object]:
    if sidecars or runtimes:
        raise ValueError(f"portable plugin {plugin_id} does not accept sidecar or runtime inputs")
    files = collect_runtime_files(source_dir, recipe=None)
    with stage_files(source_dir, files) as staging:
        artifact = emit_verified_archive(
            staging, output_dir, plugin_id=plugin_id, version=version, os_name="any", arch="any"
        )
    return _write_release_manifest(
        output_dir,
        plugin_id=plugin_id,
        version=version,
        engines=engines,
        source_repo=source_repo,
        source_sha=source_sha,
        tag=tag,
        artifacts=[artifact],
        provenance=None,
    )


def _package_native(
    source_dir: Path,
    output_dir: Path,
    *,
    recipe: NativeSidecarRecipe,
    version: str,
    engines: dict[str, str],
    source_repo: str,
    source_sha: str,
    tag: str,
    sidecars: Mapping[str, Path],
    runtimes: Mapping[str, Path],
) -> dict[str, object]:
    if source_repo != recipe.source_repository:
        raise ValueError(f"source_repo {source_repo} does not match recipe {recipe.source_repository}")
    validated_binaries, validated_runtimes = _validate_native_inputs(recipe, sidecars=sidecars, runtimes=runtimes)
    provenance = provenance_for_inputs(recipe, source_sha, validated_binaries, validated_runtimes)
    files = collect_runtime_files(source_dir, recipe=recipe)
    artifacts: list[dict[str, str]] = []
    runtime_dir_name = packed_runtime_directory(recipe).as_posix() if recipe.requires_packed_runtime else None
    for target in recipe.targets:
        runtime_input = validated_runtimes.get(target.rust_target)
        binary_path = validated_binaries[target.rust_target]
        with stage_native_target(
            source_dir, files, recipe=recipe, target=target, binary=binary_path, runtime=runtime_input
        ) as staging:
            artifacts.append(
                emit_verified_archive(
                    staging,
                    output_dir,
                    plugin_id=recipe.plugin_id,
                    version=version,
                    os_name=target.os_name,
                    arch=target.arch,
                    runtime_dir_name=runtime_dir_name,
                    binary_sha256=sha256_file(binary_path),
                    runtime_manifest_sha256=runtime_input.manifest_sha256 if runtime_input else None,
                )
            )
    return _write_release_manifest(
        output_dir,
        plugin_id=recipe.plugin_id,
        version=version,
        engines=engines,
        source_repo=source_repo,
        source_sha=source_sha,
        tag=tag,
        artifacts=artifacts,
        provenance=provenance,
    )


def _validate_native_inputs(
    recipe: NativeSidecarRecipe,
    *,
    sidecars: Mapping[str, Path],
    runtimes: Mapping[str, Path],
) -> tuple[dict[str, Path], dict[str, PackedRuntimeInput]]:
    expected_targets = {target.rust_target for target in recipe.targets}
    if set(sidecars) != expected_targets:
        raise ValueError(f"{recipe.plugin_id} sidecar targets must equal {sorted(expected_targets)}")
    binaries = {
        target.rust_target: require_regular_input(sidecars[target.rust_target], recipe.max_binary_bytes)
        for target in recipe.targets
    }
    if not recipe.requires_packed_runtime:
        if runtimes:
            raise ValueError(f"{recipe.plugin_id} does not accept packed runtime inputs")
        return binaries, {}
    if set(runtimes) != expected_targets:
        raise ValueError(f"{recipe.plugin_id} runtime targets must equal {sorted(expected_targets)}")
    packed: dict[str, PackedRuntimeInput] = {}
    for target in recipe.targets:
        root = runtimes[target.rust_target].resolve(strict=True)
        manifest_bytes, _ = packed_runtime_manifest(recipe, root, target)
        packed[target.rust_target] = PackedRuntimeInput(
            root=root, manifest=manifest_bytes, manifest_sha256=sha256_bytes(manifest_bytes)
        )
    return binaries, packed


def _write_release_manifest(
    output_dir: Path,
    *,
    plugin_id: str,
    version: str,
    engines: dict[str, str],
    source_repo: str,
    source_sha: str,
    tag: str,
    artifacts: list[dict[str, str]],
    provenance: dict[str, object] | None,
) -> dict[str, object]:
    rel_id = canonical_release_id(version=version, engines=engines, artifacts=artifacts, provenance=provenance)
    document: dict[str, object] = {
        "schemaVersion": RELEASE_MANIFEST_SCHEMA_VERSION,
        "pluginId": plugin_id,
        "version": version,
        "source": {"repository": source_repo, "ref": "refs/heads/main", "sha": source_sha, "tag": tag},
        "engines": engines,
        "releaseId": rel_id,
        "artifacts": artifacts,
    }
    if provenance is not None:
        document["nativeSidecarProvenance"] = provenance
    (output_dir / "release-manifest.json").write_bytes(stable_json(document))
    return document


def _parse_kv_paths(entries: Sequence[str], *, flag: str) -> dict[str, Path]:
    parsed: dict[str, Path] = {}
    for entry in entries:
        target, sep, raw_path = entry.partition("=")
        if not sep or not target or not raw_path or target in parsed:
            raise ValueError(f"{flag} entries must be unique <rust-target>=<path>: {entry!r}")
        parsed[target] = Path(raw_path)
    return parsed


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--plugin-id", required=True)
    parser.add_argument("--source-repo", required=True)
    parser.add_argument("--source-sha", required=True)
    parser.add_argument("--tag", required=True)
    parser.add_argument("--sidecar", action="append", default=[])
    parser.add_argument("--runtime", action="append", default=[])
    args = parser.parse_args()
    result = package_plugin(
        args.source_dir,
        args.output_dir,
        plugin_id=args.plugin_id,
        source_repo=args.source_repo,
        source_sha=args.source_sha,
        tag=args.tag,
        sidecars=_parse_kv_paths(args.sidecar, flag="--sidecar"),
        runtimes=_parse_kv_paths(args.runtime, flag="--runtime"),
    )
    print(json.dumps({"pluginId": result["pluginId"], "version": result["version"], "releaseId": result["releaseId"]}))


if __name__ == "__main__":
    main()
