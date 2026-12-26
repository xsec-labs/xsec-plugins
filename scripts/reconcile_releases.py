#!/usr/bin/env python3
"""Version gate for plugin release workflows and daily reconciliation planner."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
import subprocess
import urllib.error
import urllib.request

from marketplace_models import (
    CATALOG_DIR_NAME,
    MARKET_META_DIR,
    MARKETPLACE_REPOSITORY,
    REGISTRY_RELATIVE,
    RELEASES_FILENAME,
    parse_semver,
    validate_plugin_id,
)

RAW_RELEASES_URL_TEMPLATE = (
    f"https://raw.githubusercontent.com/{MARKETPLACE_REPOSITORY}/main/"
    f"{CATALOG_DIR_NAME}/{{plugin_id}}/{MARKET_META_DIR}/{RELEASES_FILENAME}"
)
HTTP_TIMEOUT_SECONDS = 20


def check_version_against_published(
    *, plugin_id: str, candidate_version: str, published_versions: set[str]
) -> dict[str, object]:
    """Decide whether candidate_version should publish, skip, or fail fast."""

    validate_plugin_id(plugin_id)
    candidate_key = parse_semver(candidate_version, label=f"{plugin_id}.version")
    if candidate_version in published_versions:
        return {"action": "skip", "reason": "already-published", "version": candidate_version}
    if published_versions:
        latest = max(published_versions, key=lambda ver: parse_semver(ver))
        if candidate_key <= parse_semver(latest):
            raise ValueError(
                f"{plugin_id} version {candidate_version} must be strictly newer than published {latest}"
            )
    return {"action": "publish", "version": candidate_version}


def fetch_published_versions(*, plugin_id: str, releases_url: str | None = None) -> set[str]:
    """Read currently published SemVer versions from xsec-plugins raw releases.json."""

    url = releases_url or RAW_RELEASES_URL_TEMPLATE.format(plugin_id=validate_plugin_id(plugin_id))
    request = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "xsec-plugin-release"})
    try:
        with urllib.request.urlopen(request, timeout=HTTP_TIMEOUT_SECONDS) as response:
            document = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        if error.code == 404:
            return set()
        raise RuntimeError(f"failed to fetch published releases ({error.code}): {url}") from error
    return {str(item["version"]) for item in document.get("releases", []) if isinstance(item, dict) and "version" in item}


def plan_reconcile(root: Path, *, plugin_id: str | None = None) -> dict[str, list[dict[str, str]]]:
    """Find active plugins whose latest GitHub Release v<ver> is not yet indexed."""

    registry = json.loads((root / REGISTRY_RELATIVE).read_text(encoding="utf-8"))
    pending: list[dict[str, str]] = []
    skipped: list[dict[str, str]] = []
    for entry in registry.get("plugins", []):
        current_id = str(entry["pluginId"])
        if plugin_id is not None and current_id != plugin_id:
            continue
        if entry.get("status") != "active":
            skipped.append({"pluginId": current_id, "reason": "inactive"})
            continue
        _classify_plugin_for_reconcile(root, entry=entry, pending=pending, skipped=skipped)
    return {"pending": pending, "skipped": skipped}


def _classify_plugin_for_reconcile(
    root: Path,
    *,
    entry: dict[str, object],
    pending: list[dict[str, str]],
    skipped: list[dict[str, str]],
) -> None:
    plugin_id = str(entry["pluginId"])
    repo = str(entry["source"]["repository"])
    latest = _gh_latest_release(repo)
    if latest is None:
        skipped.append({"pluginId": plugin_id, "reason": "no-github-release"})
        return
    tag = str(latest["tag_name"])
    if not tag.startswith("v"):
        skipped.append({"pluginId": plugin_id, "reason": f"non-semver-tag:{tag}"})
        return
    version = tag.removeprefix("v")
    published = _local_published_versions(root, plugin_id=plugin_id)
    if version in published:
        skipped.append({"pluginId": plugin_id, "reason": "up-to-date"})
        return
    if published and parse_semver(version) <= max(parse_semver(v) for v in published):
        skipped.append({"pluginId": plugin_id, "reason": f"older-than-published:{version}"})
        return
    sha = _gh_tag_commit_sha(repo, tag=tag)
    pending.append({"pluginId": plugin_id, "repository": repo, "version": version, "releaseTag": tag, "sourceSha": sha})


def _local_published_versions(root: Path, *, plugin_id: str) -> set[str]:
    path = root / CATALOG_DIR_NAME / plugin_id / MARKET_META_DIR / RELEASES_FILENAME
    if not path.is_file():
        return set()
    document = json.loads(path.read_text(encoding="utf-8"))
    return {str(item["version"]) for item in document.get("releases", []) if isinstance(item, dict) and "version" in item}


def _gh_latest_release(repo: str) -> dict[str, object] | None:
    result = subprocess.run(
        ["gh", "api", f"repos/{repo}/releases/latest"],
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    if result.returncode != 0:
        if "404" in result.stderr or "Not Found" in result.stdout:
            return None
        raise RuntimeError(f"gh api releases/latest failed for {repo}: {result.stderr.strip()}")
    return json.loads(result.stdout)


def _gh_tag_commit_sha(repo: str, *, tag: str) -> str:
    result = subprocess.run(
        ["gh", "api", f"repos/{repo}/commits/{tag}", "--jq", ".sha"],
        check=True,
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )
    return result.stdout.strip()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)
    check_cmd = subparsers.add_parser("check-version")
    check_cmd.add_argument("--plugin-id", required=True)
    check_cmd.add_argument("--version", required=True)
    check_cmd.add_argument("--catalog-root", type=Path)
    check_cmd.add_argument("--releases-url")
    reconcile_cmd = subparsers.add_parser("plan-reconcile")
    reconcile_cmd.add_argument("--root", type=Path, default=Path("."))
    reconcile_cmd.add_argument("--plugin-id")
    args = parser.parse_args()
    if args.command == "check-version":
        if args.catalog_root is not None:
            published = _local_published_versions(args.catalog_root, plugin_id=validate_plugin_id(args.plugin_id))
        else:
            published = fetch_published_versions(plugin_id=args.plugin_id, releases_url=args.releases_url)
        print(json.dumps(check_version_against_published(
            plugin_id=args.plugin_id,
            candidate_version=args.version,
            published_versions=published,
        )))
        return
    print(json.dumps(plan_reconcile(args.root, plugin_id=args.plugin_id), indent=2))


if __name__ == "__main__":
    main()
