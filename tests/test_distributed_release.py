"""Real-boundary unit tests for distributed plugin packaging, ingestion, and catalog validation."""

from __future__ import annotations

import json
from pathlib import Path
import sys
import tempfile
import unittest
import zipfile

SCRIPTS_DIR = Path(__file__).resolve().parent.parent / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from archive_safety import inspect_archive
from ingest_release import ingest_release
from marketplace_models import (
    CATALOG_DIR_NAME,
    MARKETPLACE_INDEX_RELATIVE,
    REGISTRY_RELATIVE,
    canonical_release_id,
    stable_json,
    validate_github_release_asset_url,
)
from native_sidecars import NATIVE_SIDECAR_TARGET_MATRIX_VERSION
from package_plugin import package_plugin
from reconcile_releases import check_version_against_published
from validate_catalog import validate_catalog

SAMPLE_SHA = "a" * 40
FRONTEND_ID = "com.xsec.workspace.approvals"
FRONTEND_REPO = "xsec-labs/xsec-plugin-approvals"
GO_ID = "com.xsec.attack-path"
GO_REPO = "xsec-labs/xsec-plugin-attack-path"


def _write_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(stable_json(data))


def _create_frontend_source(root: Path, *, version: str) -> Path:
    src = root / "frontend-src-repo"
    _write_json(
        src / "plugin.json",
        {
            "name": FRONTEND_ID,
            "version": version,
            "description": "Files plugin",
            "extensions": {
                "com.xsec.desktop": {
                    "schemaVersion": 3,
                    "engines": {"xsec": ">=0.1.0", "pluginApi": "^2.0.0"},
                    "entrypoints": {"frontend": "./com.xsec.desktop/frontend/index.js"},
                    "permissions": {},
                }
            },
        },
    )
    _write_json(src / ".codex-plugin/plugin.json", {"name": FRONTEND_ID, "version": version})
    (src / "com.xsec.desktop/frontend").mkdir(parents=True, exist_ok=True)
    (src / "com.xsec.desktop/frontend/index.js").write_text("export default {};\n", encoding="utf-8")
    (src / "tests").mkdir(parents=True, exist_ok=True)
    (src / "tests/unit.test.mjs").write_text("console.log('dev test');\n", encoding="utf-8")
    (src / "frontend-src").mkdir(parents=True, exist_ok=True)
    (src / "frontend-src/index.ts").write_text("export const dev = true;\n", encoding="utf-8")
    (src / ".xsec-factory-tools/scripts").mkdir(parents=True, exist_ok=True)
    (src / ".xsec-factory-tools/scripts/package_plugin.py").write_text("# ci helper\n", encoding="utf-8")
    (src / "package.json").write_text('{"name":"dev"}\n', encoding="utf-8")
    return src


def _create_go_source(root: Path, *, version: str) -> tuple[Path, dict[str, Path]]:
    src = root / "go-src-repo"
    _write_json(
        src / "plugin.json",
        {
            "name": GO_ID,
            "version": version,
            "description": "Attack path",
            "extensions": {
                "com.xsec.desktop": {
                    "schemaVersion": 3,
                    "engines": {"xsec": ">=0.1.0", "pluginApi": "^2.0.0"},
                    "entrypoints": {"frontend": "./com.xsec.desktop/frontend/index.js"},
                    "permissions": {
                        "mcp.servers.register": {"reason": "register mcp"},
                        "native.execute": {"reason": "run binary"},
                    },
                }
            },
        },
    )
    _write_json(
        src / "mcp.json",
        {
            "mcpServers": {
                "attack-path": {
                    "type": "stdio",
                    "command": "./bin/attack-path-mcp",
                    "args": [],
                    "cwd": "${PLUGIN_DATA}",
                }
            }
        },
    )
    (src / "com.xsec.desktop/frontend").mkdir(parents=True, exist_ok=True)
    (src / "com.xsec.desktop/frontend/index.js").write_text("export default {};\n", encoding="utf-8")
    (src / "sidecar/cmd/attack-path-mcp").mkdir(parents=True, exist_ok=True)
    (src / "sidecar/cmd/attack-path-mcp/main.go").write_text("package main\nfunc main() {}\n", encoding="utf-8")
    bins_dir = root / "bins"
    bins_dir.mkdir(parents=True, exist_ok=True)
    sidecars: dict[str, Path] = {}
    for target in ("aarch64-apple-darwin", "x86_64-unknown-linux-gnu", "x86_64-pc-windows-msvc"):
        binary = bins_dir / target
        binary.write_bytes(f"FAKE-ELF-{target}".encode("utf-8"))
        binary.chmod(0o755)
        sidecars[target] = binary
    return src, sidecars


def _create_center_repo(root: Path) -> Path:
    center = root / "center"
    _write_json(
        center / REGISTRY_RELATIVE,
        {
            "schemaVersion": 2,
            "plugins": [
                {
                    "pluginId": FRONTEND_ID,
                    "trustTier": "first-party",
                    "source": {"repository": FRONTEND_REPO, "path": ".", "refs": {"beta": "refs/heads/main", "stable": "refs/heads/main"}},
                    "policy": {"installation": "INSTALLED_BY_DEFAULT", "authentication": "ON_INSTALL"},
                    "category": "Project",
                    "displayNameEn": "Project files",
                    "descriptionZh": "浏览和预览项目目录里的文件。",
                    "status": "active",
                },
                {
                    "pluginId": GO_ID,
                    "trustTier": "first-party",
                    "source": {"repository": GO_REPO, "path": ".", "refs": {"beta": "refs/heads/main", "stable": "refs/heads/main"}},
                    "policy": {"installation": "AVAILABLE", "authentication": "ON_INSTALL"},
                    "category": "Security",
                    "displayNameEn": "Attack path",
                    "descriptionZh": "把目标、线索和漏洞连成路径图。",
                    "status": "active",
                },
            ],
        },
    )
    _write_json(
        center / MARKETPLACE_INDEX_RELATIVE,
        {"name": "xsec-official", "interface": {"displayName": "XSEC 官方插件市场"}, "plugins": []},
    )
    return center


class DistributedReleaseTest(unittest.TestCase):
    def test_frontend_package_prunes_dev_files_and_ingests_cleanly(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            src = _create_frontend_source(root, version="2.2.0")
            bundle = root / "bundle"
            manifest = package_plugin(
                src,
                bundle,
                plugin_id=FRONTEND_ID,
                source_repo=FRONTEND_REPO,
                source_sha=SAMPLE_SHA,
                tag="v2.2.0",
                sidecars={},
                runtimes={},
            )
            self.assertEqual(len(manifest["artifacts"]), 1)
            archive_path = bundle / manifest["artifacts"][0]["filename"]
            with zipfile.ZipFile(archive_path, "r") as zf:
                names = set(zf.namelist())
            self.assertIn("plugin.json", names)
            self.assertIn("com.xsec.desktop/frontend/index.js", names)
            self.assertNotIn("tests/unit.test.mjs", names)
            self.assertNotIn("frontend-src/index.ts", names)
            self.assertNotIn("package.json", names)

            center = _create_center_repo(root)
            ingested = ingest_release(
                center,
                plugin_id=FRONTEND_ID,
                manifest_path=bundle / "release-manifest.json",
                artifacts_dir=bundle,
                expected_source_sha=SAMPLE_SHA,
            )
            self.assertEqual(ingested["tag"], f"{FRONTEND_ID}-v2.2.0")
            releases_doc = json.loads((center / CATALOG_DIR_NAME / FRONTEND_ID / ".xsec-market/releases.json").read_text())
            url = releases_doc["releases"][0]["artifacts"][0]["url"]
            self.assertTrue(url.startswith("https://github.com/xsec-labs/xsec-plugins/releases/download/"))

    def test_go_sidecar_packages_v3_three_targets_and_validates_catalog(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            center = _create_center_repo(root)
            fe_src = _create_frontend_source(root, version="2.2.0")
            fe_bundle = root / "fe-bundle"
            package_plugin(
                fe_src, fe_bundle, plugin_id=FRONTEND_ID, source_repo=FRONTEND_REPO,
                source_sha=SAMPLE_SHA, tag="v2.2.0", sidecars={}, runtimes={},
            )
            ingest_release(
                center, plugin_id=FRONTEND_ID, manifest_path=fe_bundle / "release-manifest.json",
                artifacts_dir=fe_bundle, expected_source_sha=SAMPLE_SHA,
            )

            go_src, sidecars = _create_go_source(root, version="2.3.1")
            go_bundle = root / "go-bundle"
            manifest = package_plugin(
                go_src, go_bundle, plugin_id=GO_ID, source_repo=GO_REPO,
                source_sha=SAMPLE_SHA, tag="v2.3.1", sidecars=sidecars, runtimes={},
            )
            self.assertEqual(manifest["nativeSidecarProvenance"]["targetMatrixVersion"], NATIVE_SIDECAR_TARGET_MATRIX_VERSION)
            self.assertEqual(len(manifest["artifacts"]), 3)
            targets = {(a["os"], a["arch"]) for a in manifest["artifacts"]}
            self.assertEqual(targets, {("macos", "aarch64"), ("linux", "x86_64"), ("windows", "x86_64")})
            win_art = next(a for a in manifest["artifacts"] if a["os"] == "windows")
            with zipfile.ZipFile(go_bundle / win_art["filename"], "r") as zf:
                self.assertIn("bin/attack-path-mcp.exe", zf.namelist())
                self.assertNotIn("sidecar/cmd/attack-path-mcp/main.go", zf.namelist())
                mcp = json.loads(zf.read("mcp.json").decode("utf-8"))
                self.assertEqual(mcp["mcpServers"]["attack-path"]["command"], "./bin/attack-path-mcp.exe")

            ingest_release(
                center, plugin_id=GO_ID, manifest_path=go_bundle / "release-manifest.json",
                artifacts_dir=go_bundle, expected_source_sha=SAMPLE_SHA,
            )
            summary = validate_catalog(center)
            self.assertEqual(summary, {"plugins": 2, "releases": 2})

            with self.assertRaises(ValueError):
                ingest_release(
                    center, plugin_id=GO_ID, manifest_path=go_bundle / "release-manifest.json",
                    artifacts_dir=go_bundle, expected_source_sha=SAMPLE_SHA,
                )

    def test_security_and_version_gates_fail_closed(self) -> None:
        self.assertEqual(
            check_version_against_published(plugin_id=FRONTEND_ID, candidate_version="2.2.0", published_versions={"2.2.0"})["action"],
            "skip",
        )
        self.assertEqual(
            check_version_against_published(plugin_id=FRONTEND_ID, candidate_version="2.3.0", published_versions={"2.2.0"})["action"],
            "publish",
        )
        with self.assertRaises(ValueError):
            check_version_against_published(plugin_id=FRONTEND_ID, candidate_version="2.1.0", published_versions={"2.2.0"})
        with self.assertRaises(ValueError):
            validate_github_release_asset_url("https://github.com/xsec-labs/xsec-plugin-files/releases/download/v2.2.0/a.xsec-plugin")
        with self.assertRaises(ValueError):
            validate_github_release_asset_url("https://github.com/xsec-labs/xsec-plugins/releases/download/v1/../x.xsec-plugin")

        with tempfile.TemporaryDirectory() as tmp:
            bad_zip = Path(tmp) / "bad.xsec-plugin"
            with zipfile.ZipFile(bad_zip, "w") as zf:
                zf.writestr("../escape.txt", "boom")
            with self.assertRaises(ValueError):
                inspect_archive(bad_zip, plugin_id=FRONTEND_ID, version="1.0.0", os_name="any", arch="any")

    def test_canonical_release_id_is_url_invariant(self) -> None:
        engines = {"xsec": ">=0.1.0", "pluginApi": "^2.0.0"}
        rel_a = canonical_release_id(
            version="2.2.0",
            engines=engines,
            artifacts=[{"os": "any", "arch": "any", "sha256": "b" * 64, "url": "artifacts/a.xsec-plugin"}],
        )
        rel_b = canonical_release_id(
            version="2.2.0",
            engines=engines,
            artifacts=[{"os": "any", "arch": "any", "sha256": "b" * 64, "url": "https://github.com/xsec-labs/xsec-plugins/releases/download/t/a.xsec-plugin"}],
        )
        self.assertEqual(rel_a, rel_b)

    def test_newly_registered_active_plugin_without_catalog_passes_validation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            center = _create_center_repo(root)
            fe_src = _create_frontend_source(root, version="2.2.0")
            fe_bundle = root / "fe-bundle"
            package_plugin(
                fe_src, fe_bundle, plugin_id=FRONTEND_ID, source_repo=FRONTEND_REPO,
                source_sha=SAMPLE_SHA, tag="v2.2.0", sidecars={}, runtimes={},
            )
            ingest_release(
                center, plugin_id=FRONTEND_ID, manifest_path=fe_bundle / "release-manifest.json",
                artifacts_dir=fe_bundle, expected_source_sha=SAMPLE_SHA,
            )
            # GO_ID is active in official-registry.json but not yet released into catalog/.
            summary = validate_catalog(center)
            self.assertEqual(summary, {"plugins": 1, "releases": 1})
            # Once catalog/<GO_ID> exists, omitting it from marketplace.json must fail closed.
            (center / CATALOG_DIR_NAME / GO_ID).mkdir(parents=True, exist_ok=True)
            with self.assertRaises(ValueError):
                validate_catalog(center)

    def test_listing_comes_from_the_registry_and_is_required(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            center = _create_center_repo(root)
            fe_src = _create_frontend_source(root, version="2.2.0")
            fe_bundle = root / "fe-bundle"
            package_plugin(
                fe_src, fe_bundle, plugin_id=FRONTEND_ID, source_repo=FRONTEND_REPO,
                source_sha=SAMPLE_SHA, tag="v2.2.0", sidecars={}, runtimes={},
            )
            ingest_release(
                center, plugin_id=FRONTEND_ID, manifest_path=fe_bundle / "release-manifest.json",
                artifacts_dir=fe_bundle, expected_source_sha=SAMPLE_SHA,
            )
            entry = json.loads((center / MARKETPLACE_INDEX_RELATIVE).read_text(encoding="utf-8"))["plugins"][0]
            self.assertEqual(entry["category"], "Project")
            self.assertEqual(entry["descriptionZh"], "浏览和预览项目目录里的文件。")

            # 只改注册表：和市场索引对不上，拒绝。
            registry_path, index_path = center / REGISTRY_RELATIVE, center / MARKETPLACE_INDEX_RELATIVE
            registry = json.loads(registry_path.read_text(encoding="utf-8"))
            index = json.loads(index_path.read_text(encoding="utf-8"))
            changed = json.loads(json.dumps(registry))
            changed["plugins"][0]["descriptionZh"] = "改过的简介"
            _write_json(registry_path, changed)
            with self.assertRaises(ValueError):
                validate_catalog(center)

            # 两处一起改成同一个不允许的值：值本身要被拒绝。
            for field, value in (("descriptionZh", " "), ("displayNameEn", " "), ("category", "Other")):
                bad_registry, bad_index = json.loads(json.dumps(registry)), json.loads(json.dumps(index))
                bad_registry["plugins"][0][field] = value
                bad_index["plugins"][0][field] = value
                _write_json(registry_path, bad_registry)
                _write_json(index_path, bad_index)
                with self.assertRaisesRegex(ValueError, field, msg=f"{field}={value!r}"):
                    validate_catalog(center)


if __name__ == "__main__":
    unittest.main()
