from __future__ import annotations

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import prepare_development as development
from native_sidecars import RECIPES, sha256_file
from publication_gate import requires_publication


def sidecar_fixture(plugin_id: str) -> Path:
    """Return the manifests a recipe's source is tested with.

    A retained snapshot that predates the native contract has no mcp.json, and the
    publish sign step skips it for the same reason. Such a plugin is tested with its
    declared native contract instead (tests/fixtures/native-sidecars, copied from
    xsec-labs/xsec-plugin-system-terminal at a62bfe77).
    """
    snapshot = ROOT / ".xsec-factory" / "snapshots" / plugin_id
    if (snapshot / "mcp.json").is_file():
        return snapshot
    return ROOT / "tests" / "fixtures" / "native-sidecars" / plugin_id


class DevelopmentPreparationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary = tempfile.TemporaryDirectory(prefix="xsec-development-test-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.factory = self.root / "factory"
        for plugin_id in RECIPES:
            source = self.factory / "plugins" / plugin_id
            source.mkdir(parents=True)
            for name in ("plugin.json", "mcp.json"):
                shutil.copyfile(sidecar_fixture(plugin_id) / name, source / name)
            subprocess.run(["git", "init", "--quiet", str(source)], check=True)

    def destination(self) -> Path:
        return next(iter(development.source_plan(self.factory).values()))

    @requires_publication
    def test_real_source_contract_accepts_missing_generated_entrypoints(self) -> None:
        plan = development.source_plan(self.factory)
        self.assertEqual(set(plan), set(RECIPES))
        self.assertTrue(all(not path.exists() for path in plan.values()))

    @requires_publication
    def test_install_copies_executable_and_preserves_git_excludes(self) -> None:
        destination = self.destination()
        source = destination.parent.parent
        exclude = source / ".git" / "info" / "exclude"
        exclude.write_text("/developer-notes", encoding="utf-8")
        binary = Path("/bin/echo").resolve(strict=True)
        digest = development.install_binary(binary, destination)
        self.assertEqual(digest, sha256_file(binary))
        self.assertEqual(sha256_file(destination), digest)
        self.assertFalse(destination.is_symlink())
        self.assertTrue(os.access(destination, os.X_OK))
        self.assertIn("/developer-notes\n", exclude.read_text(encoding="utf-8"))
        ignored = development.run_output(["git", "check-ignore", str(destination)], source)
        self.assertEqual(Path(ignored), destination)
        development.install_binary(binary, destination)
        pattern = f"/{destination.relative_to(source).as_posix()}"
        self.assertEqual(exclude.read_text(encoding="utf-8").splitlines().count(pattern), 1)

    @requires_publication
    def test_symlink_directory_is_rejected_before_writing(self) -> None:
        destination = self.destination()
        external = self.root / "outside"
        external.mkdir()
        destination.parent.symlink_to(external, target_is_directory=True)
        with self.assertRaisesRegex(ValueError, "regular directory"):
            development.source_plan(self.factory)
        self.assertEqual(list(external.iterdir()), [])

    @requires_publication
    def test_symlink_binary_is_rejected_before_replacement(self) -> None:
        destination = self.destination()
        destination.parent.mkdir()
        binary = Path("/bin/echo").resolve(strict=True)
        destination.symlink_to(binary)
        before = sha256_file(binary)
        with self.assertRaises(ValueError):
            development.install_binary(binary, destination)
        self.assertTrue(destination.is_symlink())
        self.assertEqual(sha256_file(binary), before)

    @requires_publication
    def test_tracked_binary_is_not_overwritten(self) -> None:
        destination = self.destination()
        destination.parent.mkdir()
        shutil.copyfile(Path("/bin/echo").resolve(strict=True), destination)
        subprocess.run(["git", "add", str(destination)], cwd=destination.parent, check=True)
        with self.assertRaisesRegex(ValueError, "must not be tracked"):
            development.source_plan(self.factory)

    @requires_publication
    def test_unexpected_mcp_command_is_rejected(self) -> None:
        destination = self.destination()
        path = destination.parent.parent / "mcp.json"
        mcp = json.loads(path.read_text(encoding="utf-8"))
        next(iter(mcp["mcpServers"].values()))["command"] = "node"
        path.write_text(json.dumps(mcp), encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "must declare"):
            development.source_plan(self.factory)
        self.assertFalse(destination.exists())

    def write_go_sidecar_module(self, plugin_id: str, *, broken: bool = False) -> None:
        recipe = RECIPES[plugin_id]
        assert recipe.go_sidecar_package is not None
        source = self.factory / "plugins" / plugin_id
        module_dir = source / recipe.go_sidecar_package.parts[0]
        package_dir = source / recipe.go_sidecar_package
        package_dir.mkdir(parents=True, exist_ok=True)
        (module_dir / "go.mod").write_text(
            f"module github.com/{recipe.source_repository}/sidecar\n\ngo 1.22\n",
            encoding="utf-8",
        )
        body = "package main\nfunc main() { broken_symbol() }\n" if broken else (
            f'package main\nimport "fmt"\nfunc main() {{ fmt.Println("{plugin_id}") }}\n'
        )
        (package_dir / "main.go").write_text(body, encoding="utf-8")

    @requires_publication
    def test_real_go_build_failure_preserves_existing_binaries(self) -> None:
        plan = development.source_plan(self.factory)
        for destination in plan.values():
            development.install_binary(Path("/bin/echo").resolve(strict=True), destination)
        before = {key: sha256_file(path) for key, path in plan.items()}
        go_plugins = [pid for pid, recipe in RECIPES.items() if recipe.go_sidecar_package is not None]
        for index, plugin_id in enumerate(go_plugins):
            self.write_go_sidecar_module(plugin_id, broken=(index == len(go_plugins) - 1))
        with self.assertRaises(subprocess.CalledProcessError):
            development.prepare(self.factory)
        self.assertEqual({key: sha256_file(path) for key, path in plan.items()}, before)

    @requires_publication
    def test_self_contained_go_sidecar_build_succeeds_without_desktop(self) -> None:
        go_plugins = [pid for pid, recipe in RECIPES.items() if recipe.go_sidecar_package is not None]
        self.assertEqual(len(go_plugins), 5)
        for plugin_id in go_plugins:
            self.write_go_sidecar_module(plugin_id)
        development.prepare(self.factory)
        for plugin_id in go_plugins:
            destination = self.factory / "plugins" / plugin_id / RECIPES[plugin_id].archive_path
            self.assertTrue(destination.is_file())
            self.assertFalse(destination.is_symlink())
            self.assertTrue(os.access(destination, os.X_OK))
            output = development.run_output([str(destination)], destination.parent)
            self.assertEqual(output, plugin_id)


if __name__ == "__main__":
    unittest.main()
