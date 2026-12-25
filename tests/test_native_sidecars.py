from __future__ import annotations

import io
import json
import shutil
import sys
import tempfile
import unittest
import zipfile
from dataclasses import replace
from pathlib import Path, PurePosixPath
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import build_market  # noqa: E402
import external_source_factory as factory  # noqa: E402
import native_sidecars  # noqa: E402
import validate_market  # noqa: E402
from publication_gate import requires_submodule


PLUGIN_ID = "com.xsec.attack-path"
PLUGIN_VERSION = "2.0.0"
SIDECAR_PATH = "bin/attack-path-mcp"
SOURCE_REVISION = "a" * 40


def write_attack_path_source(root: Path, command: str = "./bin/attack-path-mcp") -> Path:
    source = root / "source"
    frontend = source / "com.xsec.desktop" / "frontend"
    skill = source / "skills" / "attack-path"
    frontend.mkdir(parents=True)
    skill.mkdir(parents=True)
    manifest = {
        "name": PLUGIN_ID,
        "version": PLUGIN_VERSION,
        "extensions": {
            "com.xsec.desktop": {
                "schemaVersion": 2,
                "engines": {"xsec": ">=0.1.0", "pluginApi": "^1.3.0"},
                "entrypoints": {"frontend": "com.xsec.desktop/frontend/index.js"},
                "permissions": {"mcp.servers.register": {}, "native.execute": {}},
            }
        },
    }
    mcp = {"mcpServers": {"attack-path": {
        "type": "stdio",
        "command": command,
        "cwd": "${PLUGIN_DATA}",
    }}}
    (source / "plugin.json").write_text(json.dumps(manifest), encoding="utf-8")
    (source / "mcp.json").write_text(json.dumps(mcp), encoding="utf-8")
    (frontend / "index.js").write_text("export {};\n", encoding="utf-8")
    (skill / "SKILL.md").write_text("# Attack path\n", encoding="utf-8")
    return source


def sidecar_inputs(root: Path) -> dict[tuple[str, str], Path]:
    inputs: dict[tuple[str, str], Path] = {}
    for target in native_sidecars.ATTACK_PATH_RECIPE.targets:
        binary = root / target.rust_target
        binary.write_bytes(f"sidecar for {target.rust_target}\n".encode("utf-8"))
        inputs[(PLUGIN_ID, target.rust_target)] = binary
    return inputs


def native_registration() -> factory.Registration:
    return factory.Registration(
        plugin_id=PLUGIN_ID,
        trust_tier="first-party",
        repository="xsec-labs/xsec-plugin-attack-path",
        source_path=PurePosixPath("plugins") / PLUGIN_ID,
        beta_ref="refs/heads/beta",
        stable_ref="refs/heads/main",
        installation="INSTALLED_BY_DEFAULT",
        authentication="ON_INSTALL",
        category="Security",
        status="active",
    )


BROWSER_ID = native_sidecars.BROWSER_RECIPE.plugin_id
BROWSER_VERSION = "3.1.0"


def write_browser_source(root: Path) -> Path:
    source = root / "browser-source"
    frontend = source / "com.xsec.desktop" / "frontend"
    skill = source / "skills" / native_sidecars.BROWSER_RECIPE.skill_id
    frontend.mkdir(parents=True)
    skill.mkdir(parents=True)
    manifest = {
        "name": BROWSER_ID,
        "version": BROWSER_VERSION,
        "extensions": {
            "com.xsec.desktop": {
                "schemaVersion": 2,
                "engines": {"xsec": ">=0.1.0", "pluginApi": "^1.3.0"},
                "entrypoints": {"frontend": "com.xsec.desktop/frontend/index.js"},
                "permissions": {"mcp.servers.register": {}, "native.execute": {}},
            }
        },
    }
    mcp = {"mcpServers": {"browser": {
        "type": "stdio",
        "command": "./bin/browser-mcp",
        "cwd": "${PLUGIN_ROOT}",
    }}}
    (source / "plugin.json").write_text(json.dumps(manifest), encoding="utf-8")
    (source / "mcp.json").write_text(json.dumps(mcp), encoding="utf-8")
    (frontend / "index.js").write_text("export {};\n", encoding="utf-8")
    (skill / "SKILL.md").write_text("# Browser session lifecycle\n", encoding="utf-8")
    return source


def browser_inputs(root: Path) -> tuple[dict[tuple[str, str], Path], dict[tuple[str, str], Path]]:
    """One valid packed runtime and one sidecar per browser target, keyed by (plugin, rust target)."""

    runtimes: dict[tuple[str, str], Path] = {}
    sidecars: dict[tuple[str, str], Path] = {}
    for target in native_sidecars.BROWSER_RECIPE.targets:
        runtime = root / "runtime" / target.rust_target
        node = runtime / native_sidecars.browser_runtime_node_path(target)
        node.parent.mkdir(parents=True)
        node.write_bytes(f"node runtime for {target.rust_target}\n".encode("utf-8"))
        (runtime / "node-version.txt").write_text(native_sidecars.BROWSER_NODE_VERSION + "\n", encoding="ascii")
        for package in ("playwright-core", "cloakbrowser"):
            package_path = runtime / "node_modules" / package / "package.json"
            package_path.parent.mkdir(parents=True, exist_ok=True)
            package_path.write_text('{"name":"' + package + '"}\n', encoding="utf-8")
        for name in native_sidecars.BROWSER_BRIDGE_FILES:
            bridge = runtime / "bridge" / name
            bridge.parent.mkdir(parents=True, exist_ok=True)
            bridge.write_text("export {};\n", encoding="utf-8")
        runtimes[(BROWSER_ID, target.rust_target)] = runtime
        sidecar = root / "sidecars" / target.rust_target
        sidecar.parent.mkdir(parents=True, exist_ok=True)
        sidecar.write_bytes(f"browser-mcp for {target.rust_target}\n".encode("utf-8"))
        sidecars[(BROWSER_ID, target.rust_target)] = sidecar
    return runtimes, sidecars


def tree_bytes(root: Path) -> dict[str, bytes]:
    return {path.relative_to(root).as_posix(): path.read_bytes() for path in sorted(root.rglob("*")) if path.is_file()}


class NativeSidecarFactoryTests(unittest.TestCase):
    def test_first_publication_has_no_retained_native_beta_contract(self) -> None:
        recipe = native_sidecars.RECIPES["com.xsec.binary-analysis"]
        empty = {"schemaVersion": 2, "pluginId": recipe.plugin_id, "releases": [], "channels": {"beta": None, "stable": None}}
        self.assertEqual(build_market.retained_native_beta_contract(recipe, empty, "a" * 40), (recipe, None))
        with self.assertRaisesRegex(ValueError, "invalid Beta history"):
            build_market.retained_native_beta_contract(
                recipe,
                {**empty, "releases": [{"releaseId": "x"}]},
                "a" * 40,
            )

    def test_pre_native_beta_has_no_retained_native_contract(self) -> None:
        # The system terminal's Beta 2.0.0 predates the native contract and has
        # no sidecar provenance, so its first native build starts fresh.
        recipe = native_sidecars.RECIPES["com.xsec.system-terminal"]
        release_id = "sha256-" + "1" * 64
        pre_native = {
            "schemaVersion": 2,
            "pluginId": recipe.plugin_id,
            "releases": [{"releaseId": release_id, "version": "2.0.0", "engines": {}, "artifacts": []}],
            "channels": {"beta": {"releaseId": release_id}, "stable": None},
        }
        self.assertEqual(build_market.retained_native_beta_contract(recipe, pre_native, "a" * 40), (recipe, None))
        # A native Beta whose provenance is malformed is still refused.
        malformed = {**pre_native, "releases": [{**pre_native["releases"][0], "nativeSidecarProvenance": {}}]}
        with self.assertRaisesRegex(ValueError, "retained native Beta provenance is invalid"):
            build_market.retained_native_beta_contract(recipe, malformed, "a" * 40)

    def test_first_publication_does_not_reuse_a_retained_native_beta(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-native-first-publication-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            factory_root = root / "factory"
            (factory_root / ".xsec-factory" / "snapshots" / PLUGIN_ID).mkdir(parents=True)
            registration = replace(native_registration(), source_path=PurePosixPath("."))
            retained = factory.reconcile_retained_native_beta(factory_root, source, registration, root / "retained")
            self.assertEqual(retained["reusable"], "false")
            self.assertFalse((root / "retained").exists())

            # A real release history without a Beta pointer is still invalid.
            output = factory_root / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release = output / ".xsec-market" / "releases.json"
            document = json.loads(release.read_text(encoding="utf-8"))
            self.assertTrue(document["releases"])
            document["channels"]["beta"] = None
            release.write_text(json.dumps(document), encoding="utf-8")
            with self.assertRaisesRegex(factory.ExternalSourceFactoryError, "beta"):
                factory.reconcile_retained_native_beta(factory_root, source, registration, root / "retained")
            self.assertFalse((root / "retained").exists())

    def test_packed_runtime_bytes_stay_exact_in_the_archive(self) -> None:
        """Runtime files are bound to their manifest digests, so CRLF must survive."""

        recipe = native_sidecars.RECIPES["com.xsec.workspace.browser"]
        with tempfile.TemporaryDirectory(prefix="xsec-packed-runtime-bytes-") as directory:
            plugin = Path(directory) / "plugin"
            plugin.mkdir()
            (plugin / "plugin.json").write_text(json.dumps({"name": recipe.plugin_id, "version": "1.0.0"}), encoding="utf-8")
            (plugin / "notes.txt").write_bytes(b"source\r\n")
            runtime_file = plugin / "runtime" / "node_modules" / "pkg" / "index.js"
            runtime_file.parent.mkdir(parents=True)
            runtime_file.write_bytes(b"module.exports = 1;\r\n")
            archive = Path(directory) / "plugin.xsec-plugin"
            build_market.write_zip(plugin, archive, recipe)
            with zipfile.ZipFile(archive) as packed:
                self.assertEqual(packed.read("runtime/node_modules/pkg/index.js"), b"module.exports = 1;\r\n")
                self.assertEqual(packed.read("notes.txt"), b"source\n")

    def test_binary_analysis_recipe_requires_verified_engine_bundle(self) -> None:
        recipe = native_sidecars.BINARY_ANALYSIS_RECIPE
        self.assertEqual(len(recipe.targets), 4)
        self.assertEqual(recipe.packed_runtime_kind, "binary-engine")
        self.assertEqual(recipe.max_package_total_bytes, 100 * 1024 * 1024)
        self.assertEqual(recipe.max_package_entries, 4096)
        with self.assertRaisesRegex(ValueError, "missing packed runtime input"):
            native_sidecars.require_packed_runtime_inputs(recipe, {})
        with tempfile.TemporaryDirectory(prefix="xsec-binary-engine-empty-") as directory:
            with self.assertRaisesRegex(ValueError, "engine-versions.json"):
                native_sidecars.binary_engine_manifest(Path(directory), recipe.targets[0])

    def test_binary_analysis_staged_package_enforces_combined_host_quotas(self) -> None:
        recipe = native_sidecars.BINARY_ANALYSIS_RECIPE
        with tempfile.TemporaryDirectory(prefix="xsec-binary-package-quota-") as directory:
            root = Path(directory)
            staged = root / "staged"
            staged.mkdir()
            (staged / "plugin.json").write_bytes(b"{}")
            (staged / "mcp.json").write_bytes(b"{}")
            engine = staged / "engine"
            engine.mkdir()
            (engine / "engine.bin").write_bytes(b"{}")
            byte_limited = replace(
                recipe, max_package_total_bytes=5, max_package_entries=3
            )
            with self.assertRaisesRegex(ValueError, "plugin package is too large"):
                build_market.write_zip(staged, root / "too-large-bytes.zip", byte_limited)

            file_limited = replace(
                recipe, max_package_total_bytes=10, max_package_entries=2
            )
            with self.assertRaisesRegex(ValueError, "exceeds its 2-file limit"):
                build_market.write_zip(staged, root / "too-many-files.zip", file_limited)

    def test_factory_enforces_desktop_downloaded_archive_limit(self) -> None:
        self.assertEqual(build_market.MAX_PACKAGE_ARCHIVE_BYTES, 100 * 1024 * 1024)
        with tempfile.TemporaryDirectory(prefix="xsec-plugin-archive-limit-") as directory:
            artifact = Path(directory) / "oversized.zip"
            artifact.write_bytes(b"x" * 11)
            with self.assertRaisesRegex(ValueError, "archive exceeds 10 bytes"):
                build_market.require_package_archive_size(artifact, maximum_bytes=10)
            self.assertFalse(artifact.exists())

    def test_binary_engine_manifest_rejects_oversized_and_incomplete_contents(self) -> None:
        target = native_sidecars.BINARY_ANALYSIS_RECIPE.targets[0]
        base = {
            "schemaVersion": native_sidecars.BINARY_ENGINE_MANIFEST_SCHEMA_VERSION,
            "platform": "macos-arm64",
            "engineVersions": native_sidecars.BINARY_ANALYSIS_ENGINE_VERSIONS,
            "sourcePins": native_sidecars.BINARY_ANALYSIS_SOURCE_PINS,
            "sourcePatchSets": native_sidecars.BINARY_ANALYSIS_SOURCE_PATCHSETS,
            "licenseInventorySha256": "c" * 64,
        }
        with self.assertRaisesRegex(ValueError, "does not match the artifact platform"):
            native_sidecars.parse_binary_engine_manifest(
                json.dumps({**base, "schemaVersion": True, "files": []}).encode(), target
            )
        wrong_source = {
            **base,
            "sourcePins": {**native_sidecars.BINARY_ANALYSIS_SOURCE_PINS, "zlib": "0" * 40},
            "files": [],
        }
        with self.assertRaisesRegex(ValueError, "source pins"):
            native_sidecars.parse_binary_engine_manifest(json.dumps(wrong_source).encode(), target)
        wrong_inventory = {
            **base,
            "files": [{
                "path": native_sidecars.BINARY_ENGINE_LICENSE_INVENTORY,
                "sha256": "b" * 64,
                "size": 1,
            }],
        }
        with self.assertRaisesRegex(ValueError, "license inventory digest mismatch"):
            native_sidecars.parse_binary_engine_manifest(json.dumps(wrong_inventory).encode(), target)
        too_many = [
            {"path": f"sleigh/{index}.sla", "sha256": "a" * 64, "size": 1}
            for index in range(native_sidecars.MAX_BINARY_ENGINE_FILES + 1)
        ]
        with self.assertRaisesRegex(ValueError, "4,096-file limit"):
            native_sidecars.parse_binary_engine_manifest(
                json.dumps({**base, "files": too_many}).encode(), target
            )
        oversized = [
            {"path": "engine-versions.json", "sha256": "a" * 64, "size": 52_428_801},
            {"path": "sleigh/test.sla", "sha256": "b" * 64, "size": 52_428_801},
        ]
        with self.assertRaisesRegex(ValueError, "100 MiB size limit"):
            native_sidecars.parse_binary_engine_manifest(
                json.dumps({**base, "files": oversized}).encode(), target
            )
        with self.assertRaisesRegex(ValueError, "missing radare2/bin/r2"):
            native_sidecars.require_binary_engine_manifest_components(
                {
                    "engine-versions.json": "a",
                    native_sidecars.BINARY_ENGINE_LICENSE_INVENTORY: "b",
                },
                target,
            )

    def test_binary_engine_manifest_accepts_packaged_r2ghidra_library_names(self) -> None:
        for target in native_sidecars.BINARY_ANALYSIS_RECIPE.targets:
            plugin_name = {
                "macos": "core_ghidra.dylib",
                "linux": "core_ghidra.so",
                "windows": "core_ghidra.dll",
            }[target.os_name]
            paths = {
                "engine-versions.json": "a",
                native_sidecars.BINARY_ENGINE_LICENSE_INVENTORY: "b",
                "radare2/bin/r2.exe" if target.os_name == "windows" else "radare2/bin/r2": "c",
                f"radare2/plugins/{plugin_name}": "d",
                "sleigh/x86.sla": "e",
            }
            with self.subTest(platform=target.os_name, architecture=target.arch):
                native_sidecars.require_binary_engine_manifest_components(paths, target)

    def test_binary_engine_license_inventory_rejects_gpl_and_source_drift(self) -> None:
        inventory = {
            "schemaVersion": 1,
            "radare2Commit": native_sidecars.BINARY_ANALYSIS_SOURCE_PINS["radare2"],
            "components": [
                {"name": name, "license": license_id}
                for name, license_id in native_sidecars.BINARY_ANALYSIS_COMPONENT_LICENSES.items()
            ],
        }
        native_sidecars.validate_binary_engine_license_inventory(inventory)

        inventory["components"].append({"name": "legacy-plugin", "license": "GPL-2.0-or-later"})
        with self.assertRaisesRegex(ValueError, "GPL-licensed component"):
            native_sidecars.validate_binary_engine_license_inventory(inventory)

        inventory["components"].pop()
        inventory["radare2Commit"] = "0" * 40
        with self.assertRaisesRegex(ValueError, "approved radare2 source"):
            native_sidecars.validate_binary_engine_license_inventory(inventory)

    @requires_submodule("com.xsec.binary-analysis")
    def test_binary_analysis_release_sbom_contains_validated_runtime_components(self) -> None:
        source_path = ROOT / "plugins" / "com.xsec.binary-analysis" / "SBOM.spdx.json"
        source = json.loads(source_path.read_text(encoding="utf-8"))
        inventory = {
            "schemaVersion": 1,
            "radare2Commit": native_sidecars.BINARY_ANALYSIS_SOURCE_PINS["radare2"],
            "components": [
                {"name": name, "license": license_id}
                for name, license_id in native_sidecars.BINARY_ANALYSIS_COMPONENT_LICENSES.items()
            ] + [{"name": "plugin/bin/validated-plugin", "license": "MIT"}],
        }
        digest = "d" * 64

        document = native_sidecars.binary_analysis_release_sbom_document(
            source,
            inventory,
            native_sidecars.BINARY_ANALYSIS_RECIPE.targets[0],
            digest,
        )

        packages = {package["name"]: package for package in document["packages"]}
        plugin = packages["com.xsec.binary-analysis"]
        runtime_plugin = packages["plugin/bin/validated-plugin"]
        radare2 = packages["radare2"]
        self.assertEqual(document["name"], "com.xsec.binary-analysis-macos-arm64")
        self.assertTrue(document["documentNamespace"].endswith(digest))
        self.assertEqual(runtime_plugin["licenseDeclared"], "MIT")
        self.assertIn(native_sidecars.BINARY_ANALYSIS_SOURCE_PATCHSETS["radare2"], radare2["sourceInfo"])
        self.assertIn(
            {
                "spdxElementId": plugin["SPDXID"],
                "relationshipType": "DEPENDS_ON",
                "relatedSpdxElement": runtime_plugin["SPDXID"],
            },
            document["relationships"],
        )

    def test_jwt_analysis_sidecar_recipe_matches_plugin_manifest_targets(self) -> None:
        recipe = native_sidecars.JWT_ANALYSIS_RECIPE
        self.assertEqual(recipe.plugin_id, "com.xsec.jwt-analysis")
        self.assertEqual(recipe.source_repository, "xsec-labs/xsec-plugin-jwt-analysis")
        self.assertEqual(len(recipe.targets), 4)
        self.assertEqual(native_sidecars.mcp_command_for(recipe), "./bin/jwt-analysis-mcp")
        self.assertEqual(native_sidecars.mcp_command_for(recipe, recipe.targets[-1]), "./bin/jwt-analysis-mcp.exe")

    def test_browser_runtime_inputs_are_fixed_per_target_and_bound_into_provenance(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-browser-runtime-inputs-") as directory:
            root = Path(directory)
            runtime_inputs, browser_sidecars = browser_inputs(root)
            sidecars = {rust_target: path for (_, rust_target), path in browser_sidecars.items()}

            runtimes = native_sidecars.require_packed_runtime_inputs(
                native_sidecars.BROWSER_RECIPE,
                runtime_inputs,
            )
            provenance = native_sidecars.provenance_for_inputs(
                native_sidecars.BROWSER_RECIPE,
                SOURCE_REVISION,
                sidecars,
                runtimes,
            )
            verified = native_sidecars.validate_provenance(native_sidecars.BROWSER_RECIPE, provenance)
            self.assertEqual(len(verified["targets"]), 4)
            self.assertTrue(all("runtimeManifestSha256" in target for target in verified["targets"]))

    def test_retained_browser_beta_reconciliation_hands_back_its_packed_runtimes(self) -> None:
        """A retained browser Beta ships a packed runtime; reuse must pass it on or the preflight refuses the release."""

        with tempfile.TemporaryDirectory(prefix="xsec-browser-retained-runtime-") as directory:
            root = Path(directory)
            source = write_browser_source(root)
            factory_root = root / "factory"
            snapshots = factory_root / ".xsec-factory" / "snapshots"
            snapshot = snapshots / BROWSER_ID
            shutil.copytree(source, snapshot)
            runtime_inputs, sidecars = browser_inputs(root)
            build_market.build_plugin(
                source,
                snapshot,
                native_sidecar_inputs=sidecars,
                packed_runtime_inputs=runtime_inputs,
                native_sidecar_source_revision=SOURCE_REVISION,
            )

            registration = replace(
                native_registration(),
                plugin_id=BROWSER_ID,
                repository="xsec-labs/xsec-plugin-browser",
                source_path=PurePosixPath("."),
            )
            retained = factory.reconcile_retained_native_beta(factory_root, source, registration, root / "retained")
            self.assertEqual(retained["reusable"], "true")
            inputs = {(BROWSER_ID, item["rust_target"]): Path(item["path"]) for item in json.loads(retained["inputs"])}
            runtimes = {(BROWSER_ID, item["rust_target"]): Path(item["path"]) for item in json.loads(retained["runtimes"])}
            self.assertEqual(set(runtimes), set(runtime_inputs))
            for identity, runtime in runtimes.items():
                # The retained runtime is the Beta's runtime, byte for byte.
                self.assertEqual(tree_bytes(runtime), tree_bytes(runtime_inputs[identity]))

            entry = {"source": {"path": str(snapshot)}}
            with patch.object(build_market, "PLUGIN_ROOT", snapshots):
                # Without the runtimes this is the refusal the failed Factory run hit.
                with self.assertRaisesRegex(
                    ValueError,
                    "missing packed runtime input: com.xsec.workspace.browser@aarch64-apple-darwin",
                ):
                    build_market.preflight_native_sidecars([entry], inputs, {}, SOURCE_REVISION, {}, False)
                # With them, the retained sidecars reproduce the Beta's provenance.
                build_market.preflight_native_sidecars([entry], inputs, runtimes, SOURCE_REVISION, {}, False)

    def test_retained_packed_runtime_refuses_a_member_that_escapes_its_root(self) -> None:
        """A crafted runtime member must not be written beside its target runtime root."""

        recipe = native_sidecars.BROWSER_RECIPE
        with tempfile.TemporaryDirectory(prefix="xsec-browser-runtime-escape-") as directory:
            root = Path(directory)
            artifacts_dir = root / ".xsec-factory" / "snapshots" / BROWSER_ID / ".xsec-market" / "artifacts"
            artifacts_dir.mkdir(parents=True)
            artifacts = []
            for target in recipe.targets:
                name = f"{BROWSER_ID}-{target.rust_target}.xsec-plugin"
                with zipfile.ZipFile(artifacts_dir / name, "w") as archive:
                    archive.writestr("runtime/../escape.txt", b"written outside the runtime\n")
                artifacts.append({"os": target.os_name, "arch": target.arch, "url": f"artifacts/{name}", "sha256": "0" * 64})
            record = {"artifacts": artifacts}
            provenance = {"targets": [{"rustTarget": t.rust_target, "runtimeManifestSha256": "0" * 64} for t in recipe.targets]}
            destination = root / "retained"
            destination.mkdir()
            with self.assertRaisesRegex(factory.ExternalSourceFactoryError, "escaping member"):
                factory.retained_packed_runtimes(root, BROWSER_ID, record, recipe, provenance, destination)
            self.assertEqual(list(destination.iterdir()), [])

    def test_retained_packed_runtime_refuses_a_backslash_separator(self) -> None:
        """A backslash splits into parents on Windows, so the member is refused before extraction."""

        recipe = native_sidecars.BROWSER_RECIPE
        with tempfile.TemporaryDirectory(prefix="xsec-browser-runtime-backslash-") as directory:
            root = Path(directory)
            artifacts_dir = root / ".xsec-factory" / "snapshots" / BROWSER_ID / ".xsec-market" / "artifacts"
            artifacts_dir.mkdir(parents=True)
            artifacts = []
            for target in recipe.targets:
                name = f"{BROWSER_ID}-{target.rust_target}.xsec-plugin"
                with zipfile.ZipFile(artifacts_dir / name, "w") as archive:
                    archive.writestr("runtime/..\\escape.txt", b"written outside the runtime\n")
                artifacts.append({"os": target.os_name, "arch": target.arch, "url": f"artifacts/{name}", "sha256": "0" * 64})
            record = {"artifacts": artifacts}
            provenance = {"targets": [{"rustTarget": t.rust_target, "runtimeManifestSha256": "0" * 64} for t in recipe.targets]}
            destination = root / "retained"
            destination.mkdir()
            with self.assertRaisesRegex(factory.ExternalSourceFactoryError, "escaping member"):
                factory.retained_packed_runtimes(root, BROWSER_ID, record, recipe, provenance, destination)
            self.assertEqual(list(destination.iterdir()), [])

    def test_validate_market_refuses_an_unsafe_packed_runtime_member(self) -> None:
        """The artifact check's runtime extraction applies the member rules of validate_zip_member."""

        recipe = native_sidecars.BROWSER_RECIPE
        runtime_directory = native_sidecars.packed_runtime_directory(recipe).as_posix()
        for unsafe_name in (f"{runtime_directory}/../escape.txt", f"{runtime_directory}/..\\escape.txt"):
            with self.subTest(member=unsafe_name), tempfile.TemporaryDirectory(prefix="xsec-browser-validate-runtime-") as directory:
                root = Path(directory)
                source = write_browser_source(root)
                records = []
                artifacts = []
                for target in recipe.targets:
                    path = root / f"{target.rust_target}.xsec-plugin"
                    with zipfile.ZipFile(path, "w") as archive:
                        archive.writestr(native_sidecars.archive_path_for(recipe, target).as_posix(), b"sidecar\n")
                        archive.writestr(unsafe_name, b"written outside the runtime\n")
                    record = {"os": target.os_name, "arch": target.arch}
                    records.append(record)
                    artifacts.append((path, target.rust_target, record))
                with self.assertRaisesRegex(validate_market.MarketplaceValidationError, "unsafe packed runtime member"):
                    validate_market.validate_native_artifact_reproducibility(BROWSER_ID, source, records, artifacts)

    def test_new_source_revision_moves_the_native_beta_and_keeps_its_history(self) -> None:
        """A changed revision is a new native build; the retained Beta stays in history."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-revision-move-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = output / ".xsec-market" / "releases.json"
            before = json.loads(release_path.read_text(encoding="utf-8"))
            retained_release = before["releases"][0]

            manifest_path = source / "plugin.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["version"] = "2.0.1"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            moved_root = root / "moved"
            moved_root.mkdir()
            moved_inputs = sidecar_inputs(moved_root)
            for (_, rust_target), binary in moved_inputs.items():
                binary.write_bytes(f"a sidecar rebuilt at the new revision for {rust_target}\n".encode("utf-8"))
            new_revision = "b" * 40
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=moved_inputs,
                native_sidecar_source_revision=new_revision,
                native_sidecar_source_revisions={PLUGIN_ID: new_revision},
            )

            after = json.loads(release_path.read_text(encoding="utf-8"))
            self.assertEqual([item["version"] for item in after["releases"]], ["2.0.0", "2.0.1"])
            self.assertEqual(after["releases"][0]["releaseId"], retained_release["releaseId"])
            self.assertEqual(after["releases"][0]["artifacts"], retained_release["artifacts"])
            moved_release = after["releases"][1]
            self.assertEqual(after["channels"]["beta"], {"releaseId": moved_release["releaseId"]})
            self.assertEqual(moved_release["nativeSidecarProvenance"]["source"]["revision"], new_revision)
            # Each target keeps its own digest, so the comparison is per rustTarget.
            self.assertEqual(
                {target["rustTarget"]: target["sha256"] for target in moved_release["nativeSidecarProvenance"]["targets"]},
                {rust_target: build_market.sha256(path) for (_, rust_target), path in moved_inputs.items()},
            )

    def test_same_revision_rebuild_is_validated_and_keeps_the_retained_beta(self) -> None:
        """Fresh sidecars at the retained revision are validated, and the retained SemVer is kept."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-same-revision-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = output / ".xsec-market" / "releases.json"
            artifact_dir = output / ".xsec-market" / "artifacts"
            before_release = release_path.read_bytes()
            before_artifacts = tree_bytes(artifact_dir)

            rebuilt_root = root / "rebuilt"
            rebuilt_root.mkdir()
            rebuilt_inputs = sidecar_inputs(rebuilt_root)
            for binary in rebuilt_inputs.values():
                binary.write_bytes(b"a different sidecar at the same revision\n")
            with self.assertLogs("build_market", level="INFO") as logs:
                build_market.build_plugin(
                    source,
                    output,
                    native_sidecar_inputs=rebuilt_inputs,
                    native_sidecar_source_revision=SOURCE_REVISION,
                )

            self.assertEqual(release_path.read_bytes(), before_release)
            self.assertEqual(tree_bytes(artifact_dir), before_artifacts)
            log_text = "\n".join(logs.output)
            for target in native_sidecars.ATTACK_PATH_RECIPE.targets:
                self.assertIn(
                    f"packaged fresh native sidecar matches its build input: {PLUGIN_ID}@{target.rust_target}",
                    log_text,
                )
                self.assertIn(
                    f"validated retained native artifact against the fresh build: {PLUGIN_ID}@{target.rust_target}",
                    log_text,
                )
            self.assertIn(f"retained Beta {PLUGIN_VERSION} kept, fresh bytes not recorded", log_text)

    def test_same_revision_new_version_refuses_unanchored_sidecar_bytes(self) -> None:
        """A new SemVer at the retained revision cannot publish sidecar bytes the retained Beta does not anchor."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-new-version-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = output / ".xsec-market" / "releases.json"
            artifact_dir = output / ".xsec-market" / "artifacts"
            before_release = release_path.read_bytes()
            before_artifacts = tree_bytes(artifact_dir)

            manifest_path = source / "plugin.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["version"] = "2.0.1"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            tampered_root = root / "tampered"
            tampered_root.mkdir()
            tampered_inputs = sidecar_inputs(tampered_root)
            for binary in tampered_inputs.values():
                binary.write_bytes(b"an unanchored sidecar at the same revision\n")
            with self.assertRaisesRegex(ValueError, f"retained native Beta sidecars do not match {PLUGIN_ID}"):
                build_market.build_plugin(
                    source,
                    output,
                    native_sidecar_inputs=tampered_inputs,
                    native_sidecar_source_revision=SOURCE_REVISION,
                )
            self.assertEqual(release_path.read_bytes(), before_release)
            self.assertEqual(tree_bytes(artifact_dir), before_artifacts)

    def test_same_revision_new_version_records_identical_sidecars(self) -> None:
        """A new SemVer at the retained revision is recorded when its sidecars match the retained Beta's."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-identical-sidecars-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            inputs = sidecar_inputs(root)
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=inputs,
                native_sidecar_source_revision=SOURCE_REVISION,
            )

            manifest_path = source / "plugin.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["version"] = "2.0.1"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            with self.assertLogs("build_market", level="INFO") as logs:
                build_market.build_plugin(
                    source,
                    output,
                    native_sidecar_inputs=inputs,
                    native_sidecar_source_revision=SOURCE_REVISION,
                )
            recorded_lines = [line for line in logs.output if f"recorded fresh native artifact: {PLUGIN_ID} 2.0.1 " in line]
            self.assertEqual(len(recorded_lines), len(native_sidecars.ATTACK_PATH_RECIPE.targets))

            after = json.loads((output / ".xsec-market" / "releases.json").read_text(encoding="utf-8"))
            self.assertEqual([item["version"] for item in after["releases"]], [PLUGIN_VERSION, "2.0.1"])
            moved_release = after["releases"][1]
            self.assertEqual(after["channels"]["beta"], {"releaseId": moved_release["releaseId"]})
            self.assertEqual(moved_release["nativeSidecarProvenance"]["source"]["revision"], SOURCE_REVISION)
            self.assertEqual(
                {target["rustTarget"]: target["sha256"] for target in moved_release["nativeSidecarProvenance"]["targets"]},
                {rust_target: build_market.sha256(path) for (_, rust_target), path in inputs.items()},
            )

    def test_keep_path_requires_the_retained_artifact_to_embed_its_provenance_sidecar(self) -> None:
        """Keeping the retained Beta must not rest on a package whose sidecar its provenance does not record."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-anchor-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release = json.loads((output / ".xsec-market" / "releases.json").read_text(encoding="utf-8"))
            beta = build_market.selected_beta_record(release)
            assert beta is not None
            retained_provenance = beta["nativeSidecarProvenance"]
            artifact_dir = output / ".xsec-market" / "artifacts"
            recipe = native_sidecars.recipe_for_source(PLUGIN_ID, source)
            rebuilt_root = root / "rebuilt"
            rebuilt_root.mkdir()
            rebuilt_inputs = sidecar_inputs(rebuilt_root)
            for binary in rebuilt_inputs.values():
                binary.write_bytes(b"a different sidecar at the same revision\n")
            candidates = build_market.build_candidate_artifacts(
                source,
                PLUGIN_ID,
                PLUGIN_VERSION,
                rebuilt_inputs,
                {},
                recipe,
            )

            self.assertIs(
                build_market.keep_retained_native_beta(
                    PLUGIN_ID,
                    recipe,
                    PLUGIN_VERSION,
                    beta["engines"],
                    candidates,
                    beta,
                    retained_provenance,
                    artifact_dir,
                ),
                beta,
            )
            tampered = json.loads(json.dumps(retained_provenance))
            tampered["targets"][0]["sha256"] = "f" * 64
            with self.assertRaisesRegex(ValueError, "retained native artifact sidecar does not match its provenance"):
                build_market.keep_retained_native_beta(
                    PLUGIN_ID,
                    recipe,
                    PLUGIN_VERSION,
                    beta["engines"],
                    candidates,
                    beta,
                    tampered,
                    artifact_dir,
                )

    def test_same_revision_refuses_a_non_sidecar_change(self) -> None:
        """Fresh sidecars do not excuse source drift: the rest of the package must match the retained Beta."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-source-drift-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = output / ".xsec-market" / "releases.json"
            before = release_path.read_bytes()
            (source / "skills" / "attack-path" / "SKILL.md").write_text("# Changed\n", encoding="utf-8")

            with self.assertRaisesRegex(ValueError, "fresh native package differs from retained"):
                build_market.build_plugin(
                    source,
                    output,
                    native_sidecar_inputs=sidecar_inputs(root),
                    native_sidecar_source_revision=SOURCE_REVISION,
                )
            self.assertEqual(release_path.read_bytes(), before)

    def test_same_revision_refuses_a_manifest_change(self) -> None:
        """Fresh sidecars do not excuse manifest drift: plugin.json is outside the sidecar and must match the retained Beta."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-manifest-drift-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = output / ".xsec-market" / "releases.json"
            before = release_path.read_bytes()
            manifest_path = source / "plugin.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["description"] = "Changed description at the same version."
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")

            with self.assertRaisesRegex(ValueError, "fresh native package differs from retained"):
                build_market.build_plugin(
                    source,
                    output,
                    native_sidecar_inputs=sidecar_inputs(root),
                    native_sidecar_source_revision=SOURCE_REVISION,
                )
            self.assertEqual(release_path.read_bytes(), before)

    def test_same_revision_refuses_an_added_member(self) -> None:
        """Fresh sidecars do not excuse a new package member: the member set must match the retained Beta."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-added-member-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = output / ".xsec-market" / "releases.json"
            before = release_path.read_bytes()
            (source / "skills" / "attack-path" / "EXTRA.md").write_text("# Extra\n", encoding="utf-8")

            with self.assertRaisesRegex(ValueError, "fresh native package differs from retained"):
                build_market.build_plugin(
                    source,
                    output,
                    native_sidecar_inputs=sidecar_inputs(root),
                    native_sidecar_source_revision=SOURCE_REVISION,
                )
            self.assertEqual(release_path.read_bytes(), before)

    def test_same_revision_refuses_a_removed_member(self) -> None:
        """Fresh sidecars do not excuse a dropped package member: the member set must match the retained Beta."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-removed-member-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            extra = source / "skills" / "attack-path" / "EXTRA.md"
            extra.write_text("# Extra\n", encoding="utf-8")
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = output / ".xsec-market" / "releases.json"
            before = release_path.read_bytes()
            extra.unlink()

            with self.assertRaisesRegex(ValueError, "fresh native package differs from retained"):
                build_market.build_plugin(
                    source,
                    output,
                    native_sidecar_inputs=sidecar_inputs(root),
                    native_sidecar_source_revision=SOURCE_REVISION,
                )
            self.assertEqual(release_path.read_bytes(), before)

    def test_same_revision_refuses_changed_engines(self) -> None:
        """A same-revision rebuild cannot move the engine range of a retained SemVer."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-engines-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            manifest_path = source / "plugin.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["extensions"]["com.xsec.desktop"]["engines"]["xsec"] = ">=0.2.0"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")

            with self.assertRaisesRegex(ValueError, "already contains immutable content for version 2.0.0"):
                build_market.build_plugin(
                    source,
                    output,
                    native_sidecar_inputs=sidecar_inputs(root),
                    native_sidecar_source_revision=SOURCE_REVISION,
                )

    def test_same_revision_refuses_a_tampered_retained_artifact(self) -> None:
        """The retained package is checked against its release record before it is kept."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-tampered-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = output / ".xsec-market" / "releases.json"
            before = release_path.read_bytes()
            recorded = json.loads(before)["releases"][0]["artifacts"][0]
            tampered_path = output / ".xsec-market" / recorded["url"]
            tampered_path.write_bytes(b"tampered retained artifact\n")

            rebuilt_root = root / "rebuilt"
            rebuilt_root.mkdir()
            rebuilt_inputs = sidecar_inputs(rebuilt_root)
            for binary in rebuilt_inputs.values():
                binary.write_bytes(b"a different sidecar at the same revision\n")
            with self.assertRaisesRegex(ValueError, "retained native artifact does not match its release record"):
                build_market.build_plugin(
                    source,
                    output,
                    native_sidecar_inputs=rebuilt_inputs,
                    native_sidecar_source_revision=SOURCE_REVISION,
                )
            self.assertEqual(release_path.read_bytes(), before)

    def test_same_revision_refuses_a_missing_retained_artifact(self) -> None:
        """A retained package that is gone cannot be validated, so the same-version rebuild is refused."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-missing-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = output / ".xsec-market" / "releases.json"
            before = release_path.read_bytes()
            recorded = json.loads(before)["releases"][0]["artifacts"][0]
            (output / ".xsec-market" / recorded["url"]).unlink()

            rebuilt_root = root / "rebuilt"
            rebuilt_root.mkdir()
            rebuilt_inputs = sidecar_inputs(rebuilt_root)
            for binary in rebuilt_inputs.values():
                binary.write_bytes(b"a different sidecar at the same revision\n")
            with self.assertRaisesRegex(ValueError, "retained native artifact is missing"):
                build_market.build_plugin(
                    source,
                    output,
                    native_sidecar_inputs=rebuilt_inputs,
                    native_sidecar_source_revision=SOURCE_REVISION,
                )
            self.assertEqual(release_path.read_bytes(), before)

    def test_global_new_revision_moves_the_native_beta(self) -> None:
        """A new global revision is a new native build, as a per-plugin revision is."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-global-move-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "factory" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )

            manifest_path = source / "plugin.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["version"] = "2.0.1"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            moved_root = root / "moved"
            moved_root.mkdir()
            moved_inputs = sidecar_inputs(moved_root)
            for binary in moved_inputs.values():
                binary.write_bytes(b"a sidecar rebuilt at the new revision\n")
            new_revision = "b" * 40
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=moved_inputs,
                native_sidecar_source_revision=new_revision,
            )

            after = json.loads((output / ".xsec-market" / "releases.json").read_text(encoding="utf-8"))
            self.assertEqual([item["version"] for item in after["releases"]], ["2.0.0", "2.0.1"])
            moved_release = after["releases"][1]
            self.assertEqual(after["channels"]["beta"], {"releaseId": moved_release["releaseId"]})
            self.assertEqual(moved_release["nativeSidecarProvenance"]["source"]["revision"], new_revision)

    def test_preflight_accepts_fresh_sidecars_at_the_retained_revision(self) -> None:
        """The preflight holds the retained contract at the same revision; sidecar bytes may differ only for the kept SemVer."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-preflight-global-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            snapshots = root / "factory" / ".xsec-factory" / "snapshots"
            snapshot = snapshots / PLUGIN_ID
            shutil.copytree(source, snapshot)
            build_market.build_plugin(
                source,
                snapshot,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = snapshot / ".xsec-market" / "releases.json"
            before = release_path.read_bytes()
            entry = {"source": {"path": str(snapshot)}}

            with patch.object(build_market, "PLUGIN_ROOT", snapshots):
                # Sidecars rebuilt at the retained revision with the same bytes pass.
                reproduced = root / "reproduced"
                reproduced.mkdir()
                build_market.preflight_native_sidecars(
                    [entry],
                    sidecar_inputs(reproduced),
                    {},
                    SOURCE_REVISION,
                    {},
                    False,
                )

                # The kept SemVer 2.0.0 may carry different sidecar bytes: it publishes nothing new.
                rebuilt = root / "rebuilt"
                rebuilt.mkdir()
                rebuilt_inputs = sidecar_inputs(rebuilt)
                for binary in rebuilt_inputs.values():
                    binary.write_bytes(b"a different sidecar at the same revision\n")
                build_market.preflight_native_sidecars(
                    [entry],
                    rebuilt_inputs,
                    {},
                    SOURCE_REVISION,
                    {},
                    False,
                )

                # The snapshot now declares 2.0.1 at the retained revision. A new SemVer
                # publishes its sidecars, so different bytes are refused and identical bytes pass.
                manifest_path = snapshot / "plugin.json"
                manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
                manifest["version"] = "2.0.1"
                manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
                with self.assertRaisesRegex(ValueError, f"retained native Beta sidecars do not match {PLUGIN_ID}"):
                    build_market.preflight_native_sidecars(
                        [entry],
                        rebuilt_inputs,
                        {},
                        SOURCE_REVISION,
                        {},
                        False,
                    )
                build_market.preflight_native_sidecars(
                    [entry],
                    sidecar_inputs(reproduced),
                    {},
                    SOURCE_REVISION,
                    {},
                    False,
                )
            self.assertEqual(release_path.read_bytes(), before)

    def test_retained_native_beta_reconciliation_reuses_immutable_sidecars(self) -> None:
        """A matching source must not republish a new same-version sidecar build."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-beta-reconciliation-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            factory_root = root / "factory"
            output = factory_root / ".xsec-factory" / "snapshots" / PLUGIN_ID
            original_inputs = sidecar_inputs(root)
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=original_inputs,
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = output / ".xsec-market" / "releases.json"
            original_release = json.loads(release_path.read_text(encoding="utf-8"))
            preserved_release_bytes = json.dumps(
                original_release,
                ensure_ascii=False,
                separators=(",", ":"),
            ).encode("utf-8")
            release_path.write_bytes(preserved_release_bytes)
            rebuilt_root = root / "rebuilt"
            rebuilt_root.mkdir()
            rebuilt_inputs = sidecar_inputs(rebuilt_root)
            for binary in rebuilt_inputs.values():
                binary.write_bytes(b"a different Desktop build\n")
            with self.assertRaisesRegex(ValueError, "already contains immutable content"):
                build_market.build_plugin(
                    source,
                    output,
                    native_sidecar_inputs=rebuilt_inputs,
                    native_sidecar_source_revision="b" * 40,
                )
            with self.assertLogs("build_market", level="INFO") as logs:
                build_market.build_plugin(
                    source,
                    output,
                    native_sidecar_inputs=rebuilt_inputs,
                    native_sidecar_source_revision="b" * 40,
                    native_sidecar_source_revisions={PLUGIN_ID: SOURCE_REVISION},
                )
            self.assertIn(f"retained Beta {PLUGIN_VERSION} kept, fresh bytes not recorded", "\n".join(logs.output))
            self.assertEqual(release_path.read_bytes(), preserved_release_bytes)

            registration = replace(native_registration(), source_path=PurePosixPath("."))
            retained = factory.reconcile_retained_native_beta(
                factory_root,
                source,
                registration,
                root / "retained",
            )
            self.assertEqual(retained["reusable"], "true")
            inputs = {
                (PLUGIN_ID, item["rust_target"]): Path(item["path"])
                for item in json.loads(retained["inputs"])
            }
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=inputs,
                native_sidecar_source_revision="b" * 40,
                native_sidecar_source_revisions={PLUGIN_ID: SOURCE_REVISION},
            )
            self.assertEqual(
                json.loads(release_path.read_text(encoding="utf-8")),
                original_release,
            )
            self.assertEqual(release_path.read_bytes(), preserved_release_bytes)

    def test_first_party_native_adoption_snapshot_rebuilds_the_selected_beta(self) -> None:
        """Adoption validates native snapshots from retained Sidecar evidence."""

        with tempfile.TemporaryDirectory(prefix="xsec-native-adoption-snapshot-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            factory_root = root / "factory"
            snapshot = factory_root / ".xsec-factory" / "snapshots" / PLUGIN_ID
            snapshot.parent.mkdir(parents=True)
            shutil.copytree(source, snapshot)
            build_market.build_plugin(
                snapshot,
                snapshot,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release = json.loads((snapshot / ".xsec-market" / "releases.json").read_text(encoding="utf-8"))
            beta = release["releases"][0]

            factory.validate_disabled_snapshot_artifacts(
                factory_root,
                native_registration(),
                snapshot,
                release,
                beta,
            )

            frontend = snapshot / "com.xsec.desktop" / "frontend" / "index.js"
            frontend.write_text("export const changed = true;\n", encoding="utf-8")
            with self.assertRaisesRegex(factory.ExternalSourceFactoryError, "does not reproduce its immutable Beta artifact"):
                factory.validate_disabled_snapshot_artifacts(
                    factory_root,
                    native_registration(),
                    snapshot,
                    release,
                    beta,
                )

    def test_native_release_evidence_and_main_rebuild_bind_all_retained_sidecars(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-native-sidecar-evidence-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            factory_root = root / "factory"
            output = factory_root / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            record = json.loads((output / ".xsec-market" / "releases.json").read_text(encoding="utf-8"))["releases"][0]
            registration = native_registration()
            self.assertEqual(factory.candidate_release_id(factory_root, source, registration, record), record["releaseId"])
            event = factory.publication_event(registration, "beta", SOURCE_REVISION, record, "test-publisher")
            self.assertEqual((event["artifact"]["url"], event["artifact"]["sha256"]), (record["artifacts"][0]["url"], record["artifacts"][0]["sha256"]))

    def test_native_main_rebuild_accepts_portable_and_legacy_beta_records(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-native-sidecar-legacy-rebuild-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            factory_root = root / "factory"
            output = factory_root / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(source, output, native_sidecar_inputs=sidecar_inputs(root), native_sidecar_source_revision=SOURCE_REVISION)
            record = json.loads((output / ".xsec-market" / "releases.json").read_text(encoding="utf-8"))["releases"][0]
            legacy = json.loads(json.dumps(record))
            legacy_provenance = legacy["nativeSidecarProvenance"]
            legacy_provenance.pop("targetMatrixVersion")
            legacy_provenance["targets"] = [target for target in legacy_provenance["targets"] if target["os"] != "linux"]
            legacy["artifacts"] = [artifact for artifact in legacy["artifacts"] if artifact["os"] != "linux"]
            legacy["releaseId"] = build_market.release_id(legacy["version"], legacy["engines"], legacy["artifacts"], legacy_provenance)
            self.assertEqual(factory.candidate_release_id(factory_root, source, native_registration(), legacy), legacy["releaseId"])
            with tempfile.TemporaryDirectory(prefix="xsec-native-sidecar-portable-") as archive_directory:
                artifact_path = Path(archive_directory) / "portable.xsec-plugin"
                build_market.write_zip(source, artifact_path)
                portable_artifact = {"os": "any", "arch": "any", "url": "artifacts/portable.xsec-plugin", "sha256": build_market.sha256(artifact_path)}
            portable = {"version": record["version"], "engines": record["engines"], "artifacts": [portable_artifact]}
            portable["releaseId"] = build_market.release_id(portable["version"], portable["engines"], portable["artifacts"])
            self.assertEqual(factory.candidate_release_id(factory_root, source, native_registration(), portable), portable["releaseId"])

    def test_builds_and_validates_distinct_artifacts_for_each_supported_target(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-native-sidecar-build-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "output" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            inputs = sidecar_inputs(root)

            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=inputs,
                native_sidecar_source_revision=SOURCE_REVISION,
            )

            release = json.loads((output / ".xsec-market" / "releases.json").read_text(encoding="utf-8"))
            artifacts = release["releases"][0]["artifacts"]
            expected = {(target.os_name, target.arch) for target in native_sidecars.ATTACK_PATH_RECIPE.targets}
            self.assertEqual({(artifact["os"], artifact["arch"]) for artifact in artifacts}, expected)
            self.assertNotIn(("any", "any"), {(artifact["os"], artifact["arch"]) for artifact in artifacts})
            provenance = release["releases"][0]["nativeSidecarProvenance"]
            self.assertEqual(provenance["source"]["repository"], "xsec-labs/xsec-plugin-attack-path")
            self.assertEqual(provenance["source"]["revision"], SOURCE_REVISION)
            self.assertEqual(
                provenance["targetMatrixVersion"],
                native_sidecars.NATIVE_SIDECAR_TARGET_MATRIX_VERSION,
            )
            validate_market.validate_release(PLUGIN_ID, output)

            release_path = output / ".xsec-market" / "releases.json"
            second = release["releases"][0]["artifacts"][1]
            with (output / ".xsec-market" / second["url"]).open("ab") as handle:
                handle.write(b"unexpected archive trailer")
            second["sha256"] = build_market.sha256(output / ".xsec-market" / second["url"])
            release["releases"][0]["releaseId"] = build_market.release_id(
                PLUGIN_VERSION,
                release["releases"][0]["engines"],
                release["releases"][0]["artifacts"],
                provenance,
            )
            release["channels"]["beta"] = {"releaseId": release["releases"][0]["releaseId"]}
            release_path.write_text(json.dumps(release), encoding="utf-8")
            validated = validate_market.validate_release(PLUGIN_ID, output)
            with self.assertRaisesRegex(validate_market.MarketplaceValidationError, "not deterministic"):
                validate_market.validate_native_artifact_reproducibility(
                    PLUGIN_ID,
                    source,
                    release["releases"][0]["artifacts"],
                    validated,
                )

            for artifact, target in zip(artifacts, native_sidecars.ATTACK_PATH_RECIPE.targets, strict=True):
                artifact_path = output / ".xsec-market" / artifact["url"]
                with zipfile.ZipFile(artifact_path) as archive:
                    entrypoint = native_sidecars.archive_path_for(native_sidecars.ATTACK_PATH_RECIPE, target).as_posix()
                    self.assertEqual(archive.read(entrypoint), inputs[(PLUGIN_ID, target.rust_target)].read_bytes())
                    mcp = json.loads(archive.read("mcp.json"))
                    self.assertEqual(mcp["mcpServers"]["attack-path"]["command"], f"./{entrypoint}")
            provenance["targets"][0]["sha256"] = "f" * 64
            release["releases"][0]["releaseId"] = build_market.release_id(
                PLUGIN_VERSION,
                release["releases"][0]["engines"],
                artifacts,
                provenance,
            )
            release["channels"]["beta"] = {"releaseId": release["releases"][0]["releaseId"]}
            (output / ".xsec-market" / "releases.json").write_text(json.dumps(release), encoding="utf-8")
            with self.assertRaisesRegex(validate_market.MarketplaceValidationError, "digest does not match provenance"):
                validate_market.validate_release(PLUGIN_ID, output)

    def test_historic_three_target_provenance_remains_valid(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-native-sidecar-legacy-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "output" / ".xsec-factory" / "snapshots" / PLUGIN_ID

            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )

            release_path = output / ".xsec-market" / "releases.json"
            release = json.loads(release_path.read_text(encoding="utf-8"))
            record = release["releases"][0]
            provenance = record["nativeSidecarProvenance"]
            provenance.pop("targetMatrixVersion")
            provenance["targets"] = [
                target for target in provenance["targets"] if target["os"] != "linux"
            ]
            record["artifacts"] = [
                artifact for artifact in record["artifacts"] if artifact["os"] != "linux"
            ]
            record["releaseId"] = build_market.release_id(
                record["version"],
                record["engines"],
                record["artifacts"],
                provenance,
            )
            release["channels"]["beta"] = {"releaseId": record["releaseId"]}
            release_path.write_text(json.dumps(release), encoding="utf-8")

            validate_market.validate_release(PLUGIN_ID, output)

    def test_build_rejects_a_missing_required_native_target(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-native-sidecar-missing-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            inputs = sidecar_inputs(root)
            missing_target = native_sidecars.ATTACK_PATH_RECIPE.targets[0]
            del inputs[(PLUGIN_ID, missing_target.rust_target)]

            with self.assertRaisesRegex(ValueError, "missing native sidecar input"):
                build_market.build_plugin(
                    source,
                    root / "output",
                    native_sidecar_inputs=inputs,
                    native_sidecar_source_revision=SOURCE_REVISION,
                )

    def test_build_rejects_a_source_sidecar_with_a_windows_extension(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-native-sidecar-source-binary-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            source_binary = source / "bin" / "attack-path-mcp.exe"
            source_binary.parent.mkdir()
            source_binary.write_bytes(b"untrusted source binary")

            with self.assertRaisesRegex(ValueError, "must be supplied by the Factory recipe"):
                build_market.build_plugin(
                    source,
                    root / "output",
                    native_sidecar_inputs=sidecar_inputs(root),
                    native_sidecar_source_revision=SOURCE_REVISION,
                )

    def test_release_rejects_platform_artifacts_without_provenance(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-native-sidecar-release-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "output" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = output / ".xsec-market" / "releases.json"
            release = json.loads(release_path.read_text(encoding="utf-8"))
            record = release["releases"][0]
            record.pop("nativeSidecarProvenance")
            record["releaseId"] = build_market.release_id(
                PLUGIN_VERSION,
                record["engines"],
                record["artifacts"],
            )
            release["channels"]["beta"] = {"releaseId": record["releaseId"]}
            release_path.write_text(json.dumps(release), encoding="utf-8")

            with self.assertRaisesRegex(validate_market.MarketplaceValidationError, "requires native sidecar provenance"):
                validate_market.validate_release(PLUGIN_ID, output)

    def test_release_rejects_native_provenance_without_native_manifest_contract(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-native-sidecar-contract-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            output = root / "output" / ".xsec-factory" / "snapshots" / PLUGIN_ID
            build_market.build_plugin(
                source,
                output,
                native_sidecar_inputs=sidecar_inputs(root),
                native_sidecar_source_revision=SOURCE_REVISION,
            )
            release_path = output / ".xsec-market" / "releases.json"
            release = json.loads(release_path.read_text(encoding="utf-8"))
            record = release["releases"][0]
            artifact = output / ".xsec-market" / record["artifacts"][0]["url"]
            rewritten = artifact.with_suffix(".rewritten")
            with zipfile.ZipFile(artifact) as original, zipfile.ZipFile(rewritten, "w") as updated:
                for info in original.infolist():
                    content = original.read(info.filename)
                    if info.filename == "plugin.json":
                        manifest = json.loads(content)
                        manifest["extensions"]["com.xsec.desktop"].pop("permissions")
                        content = json.dumps(manifest).encode("utf-8")
                    updated.writestr(info, content)
            rewritten.replace(artifact)
            record["artifacts"][0]["sha256"] = build_market.sha256(artifact)
            record["releaseId"] = build_market.release_id(
                PLUGIN_VERSION,
                record["engines"],
                record["artifacts"],
                record["nativeSidecarProvenance"],
            )
            release["channels"]["beta"] = {"releaseId": record["releaseId"]}
            release_path.write_text(json.dumps(release), encoding="utf-8")

            with self.assertRaisesRegex(validate_market.MarketplaceValidationError, "must declare the native sidecar contract"):
                validate_market.validate_release(PLUGIN_ID, output)

    def test_build_rejects_missing_or_invalid_native_source_evidence(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-native-sidecar-provenance-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            inputs = sidecar_inputs(root)

            with self.assertRaisesRegex(ValueError, "requires a protected source revision"):
                build_market.build_plugin(source, root / "missing", native_sidecar_inputs=inputs)
            with self.assertRaisesRegex(ValueError, "lowercase 40-character Git SHA"):
                build_market.build_plugin(
                    source,
                    root / "invalid",
                    native_sidecar_inputs=inputs,
                    native_sidecar_source_revision="invalid",
                )

    def test_validation_rejects_any_target_and_invalid_native_entrypoints(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-native-sidecar-invalid-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            artifact = root / "any-any.xsec-plugin"
            (source / SIDECAR_PATH).parent.mkdir()
            (source / SIDECAR_PATH).write_bytes(b"sidecar")
            build_market.write_zip(source, artifact)

            with self.assertRaisesRegex(validate_market.MarketplaceValidationError, "unsupported target any/any"):
                validate_market.validate_archive(artifact, PLUGIN_ID, PLUGIN_VERSION)

            with self.assertRaisesRegex(validate_market.MarketplaceValidationError, "attack-path-mcp.exe"):
                validate_market.validate_archive(
                    artifact,
                    PLUGIN_ID,
                    PLUGIN_VERSION,
                    os_name="windows",
                    arch="x86_64",
                )

            (source / SIDECAR_PATH).unlink()
            build_market.write_zip(source, artifact)
            with self.assertRaisesRegex(validate_market.MarketplaceValidationError, "missing bin/attack-path-mcp"):
                validate_market.validate_archive(artifact, PLUGIN_ID, PLUGIN_VERSION, os_name="macos", arch="aarch64")

            invalid = write_attack_path_source(root / "invalid", command="./bin/not-attack-path")
            (invalid / "bin").mkdir()
            (invalid / "bin" / "not-attack-path").write_bytes(b"sidecar")
            build_market.write_zip(invalid, artifact)
            with self.assertRaisesRegex(validate_market.MarketplaceValidationError, "must declare attack-path"):
                validate_market.validate_archive(artifact, PLUGIN_ID, PLUGIN_VERSION, os_name="macos", arch="aarch64")


def zip_bytes(members: dict[str, bytes]) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as package:
        for name, data in members.items():
            package.writestr(name, data)
    return buffer.getvalue()


def native_contract(
    *,
    revision: str = SOURCE_REVISION,
    matrix: int = 2,
    os_name: str = "linux",
    runtime: str | None = None,
    sidecar: str = "1" * 64,
) -> dict[str, object]:
    target: dict[str, object] = {
        "rustTarget": "x86_64-unknown-linux-gnu",
        "os": os_name,
        "arch": "x86_64",
        "sha256": sidecar,
    }
    if runtime is not None:
        target["runtimeManifestSha256"] = runtime
    return {
        "source": {"repository": "xsec-labs/xsec-plugin-attack-path", "revision": revision},
        "targetMatrixVersion": matrix,
        "targets": [target],
    }


class NativeSidecarContractHelperTests(unittest.TestCase):
    def test_contract_comparison_ignores_only_the_sidecar_digests(self) -> None:
        build_market.require_same_native_contract(
            PLUGIN_ID,
            native_contract(sidecar="2" * 64),
            native_contract(sidecar="1" * 64),
        )

    def test_contract_comparison_refuses_each_pinned_field(self) -> None:
        retained = native_contract(runtime="3" * 64)
        drifted = {
            "source revision": native_contract(revision="b" * 40, runtime="3" * 64),
            "target matrix": native_contract(matrix=1, runtime="3" * 64),
            "target platform": native_contract(os_name="macos", runtime="3" * 64),
            "runtime manifest": native_contract(runtime="4" * 64),
            "runtime manifest removed": native_contract(),
        }
        for label, provenance in drifted.items():
            with self.subTest(label), self.assertRaisesRegex(
                ValueError,
                f"{PLUGIN_ID}: source, target matrix, target platform or runtime manifest differs",
            ):
                build_market.require_same_native_contract(PLUGIN_ID, provenance, retained)

    def test_retained_match_relaxes_sidecar_digests_only_for_the_kept_beta(self) -> None:
        release = {
            "channels": {"beta": {"releaseId": "r1"}},
            "releases": [{"releaseId": "r1", "version": PLUGIN_VERSION}],
        }
        retained = native_contract(runtime="3" * 64)
        new_sidecar = native_contract(runtime="3" * 64, sidecar="2" * 64)

        build_market.require_retained_native_match(PLUGIN_ID, PLUGIN_VERSION, release, new_sidecar, retained)
        with self.assertRaisesRegex(ValueError, f"retained native Beta sidecars do not match {PLUGIN_ID}"):
            build_market.require_retained_native_match(PLUGIN_ID, "2.0.1", release, new_sidecar, retained)
        build_market.require_retained_native_match(PLUGIN_ID, "2.0.1", release, retained, retained)
        with self.assertRaisesRegex(ValueError, "target platform or runtime manifest differs"):
            build_market.require_retained_native_match(
                PLUGIN_ID,
                PLUGIN_VERSION,
                release,
                native_contract(runtime="4" * 64),
                retained,
            )

    def test_native_package_digests_split_the_sidecar_from_the_other_members(self) -> None:
        package = zip_bytes({"bin/attack-path-mcp": b"sidecar\n", "skills/attack-path/SKILL.md": b"# Attack path\n"})

        sidecar_digest, members = build_market.native_package_digests(package, "bin/attack-path-mcp")

        self.assertEqual(sidecar_digest, build_market.sha256(b"sidecar\n"))
        self.assertEqual(members, {"skills/attack-path/SKILL.md": build_market.sha256(b"# Attack path\n")})

    def test_native_package_must_embed_its_sidecar(self) -> None:
        package = zip_bytes({"skills/attack-path/SKILL.md": b"# Attack path\n"})

        with self.assertRaisesRegex(ValueError, "native package lacks its sidecar bin/attack-path-mcp"):
            build_market.native_package_digests(package, "bin/attack-path-mcp")

    def test_fresh_candidates_must_embed_the_sidecar_their_provenance_records(self) -> None:
        with tempfile.TemporaryDirectory(prefix="xsec-native-fresh-candidates-") as directory:
            root = Path(directory)
            source = write_attack_path_source(root)
            inputs = sidecar_inputs(root)
            recipe = native_sidecars.recipe_for_source(PLUGIN_ID, source)
            provenance = build_market.native_sidecar_provenance(recipe, inputs, {}, SOURCE_REVISION)
            candidates = build_market.build_candidate_artifacts(source, PLUGIN_ID, PLUGIN_VERSION, inputs, {}, recipe)
            build_market.validate_fresh_native_candidates(PLUGIN_ID, recipe, provenance, candidates)

            target = recipe.targets[0]
            sidecar = native_sidecars.archive_path_for(recipe, target).as_posix()
            artifact, _ = candidates[0]
            tampered = [(artifact, zip_bytes({sidecar: b"tampered sidecar\n"})), *candidates[1:]]
            with self.assertRaisesRegex(
                ValueError,
                f"fresh native sidecar does not match its provenance: {PLUGIN_ID}@{target.rust_target}",
            ):
                build_market.validate_fresh_native_candidates(PLUGIN_ID, recipe, provenance, tampered)

    def test_selected_beta_record_follows_the_beta_pointer(self) -> None:
        release = {
            "channels": {"beta": {"releaseId": "r2"}},
            "releases": [{"releaseId": "r1", "version": "1.0.0"}, {"releaseId": "r2", "version": "2.0.0"}],
        }
        self.assertEqual(build_market.selected_beta_record(release), {"releaseId": "r2", "version": "2.0.0"})

        release["channels"] = {"beta": None}
        self.assertIsNone(build_market.selected_beta_record(release))


if __name__ == "__main__":
    unittest.main()
