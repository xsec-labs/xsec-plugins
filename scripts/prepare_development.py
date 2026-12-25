#!/usr/bin/env python3
"""Build the official self-contained native MCP entrypoints for local development."""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import tempfile

from native_sidecars import (
    RECIPES,
    NativeSidecarRecipe,
    recipe_for_source,
    require_regular_input,
    sha256_file,
)


FACTORY_ROOT = Path(__file__).resolve().parents[1]
EXECUTABLE_MODE = 0o755
LOCAL_GO_TARGETS = {
    ("darwin", "arm64"): "aarch64-apple-darwin",
    ("darwin", "amd64"): "x86_64-apple-darwin",
    ("linux", "amd64"): "x86_64-unknown-linux-gnu",
}


def run_output(args: list[str], cwd: Path) -> str:
    return subprocess.run(args, cwd=cwd, check=True, text=True, stdout=subprocess.PIPE).stdout.strip()


def regular_directory(path: Path) -> Path:
    metadata = path.lstat()
    if not stat.S_ISDIR(metadata.st_mode):
        raise ValueError(f"expected a regular directory: {path}")
    return path.resolve(strict=True)


def source_plan(factory: Path) -> dict[str, Path]:
    """Validate every destination before compiling or changing any plugin."""
    plugins = regular_directory(factory / "plugins")
    destinations = {}
    for plugin_id, recipe in RECIPES.items():
        source = regular_directory(plugins / plugin_id)
        manifest = json.loads((source / "plugin.json").read_text(encoding="utf-8"))
        if manifest.get("name") != plugin_id or recipe_for_source(plugin_id, source) != recipe:
            raise ValueError(f"unexpected native source contract: {source}")
        git_root = run_output(["git", "rev-parse", "--show-toplevel"], source)
        if Path(git_root).resolve() != source:
            raise ValueError(f"plugin must be an independent Git project: {source}")
        destination = source / recipe.archive_path
        validate_destination(destination)
        if run_output(["git", "ls-files", "--", str(recipe.archive_path)], source):
            raise ValueError(f"development binary must not be tracked by Git: {destination}")
        destinations[plugin_id] = destination
    return destinations


def validate_destination(destination: Path) -> None:
    if os.path.lexists(destination.parent):
        regular_directory(destination.parent)
    if os.path.lexists(destination):
        require_regular_input(destination)


def local_go_host(cwd: Path) -> tuple[str, str, str]:
    """Return (rust_target, goos, goarch) for the local Go toolchain."""
    goos = run_output(["go", "env", "GOOS"], cwd)
    goarch = run_output(["go", "env", "GOARCH"], cwd)
    rust_target = LOCAL_GO_TARGETS.get((goos, goarch))
    if rust_target is None:
        raise ValueError(f"unsupported native development Go host: {goos}/{goarch}")
    for recipe in RECIPES.values():
        if recipe.go_sidecar_package is not None and rust_target not in {target.rust_target for target in recipe.targets}:
            raise ValueError(f"unsupported native development target: {rust_target}")
    return rust_target, goos, goarch


def build_go_sidecar(
    source: Path,
    recipe: NativeSidecarRecipe,
    output_path: Path,
    *,
    goos: str,
    goarch: str,
) -> Path:
    """Compile one plugin's self-contained Go sidecar module."""
    if recipe.go_sidecar_package is None:
        raise ValueError(f"plugin does not declare a Go sidecar package: {recipe.plugin_id}")
    module_dir = regular_directory(source / recipe.go_sidecar_package.parts[0])
    require_regular_input(module_dir / "go.mod")
    package_dir = regular_directory(source / recipe.go_sidecar_package)
    rel_package = "./" + package_dir.relative_to(module_dir).as_posix()
    env = dict(os.environ)
    env["CGO_ENABLED"] = "0"
    env["GOOS"] = goos
    env["GOARCH"] = goarch
    subprocess.run(
        ["go", "build", "-trimpath", "-o", str(output_path), rel_package],
        cwd=module_dir,
        env=env,
        check=True,
    )
    return require_regular_input(output_path)


def build_go_sidecars(
    destinations: dict[str, Path],
    staging_dir: Path,
    *,
    goos: str,
    goarch: str,
) -> dict[str, Path]:
    """Build every Go sidecar from its own plugin repository into staging_dir."""
    binaries: dict[str, Path] = {}
    for plugin_id, destination in destinations.items():
        recipe = RECIPES[plugin_id]
        if recipe.go_sidecar_package is None:
            continue
        source = destination.parent.parent
        staged = staging_dir / f"{plugin_id}-{recipe.archive_path.name}"
        binaries[plugin_id] = build_go_sidecar(source, recipe, staged, goos=goos, goarch=goarch)
    return binaries


def exclude_local_binary(destination: Path) -> None:
    exclude_local_path(destination.parent.parent, destination)


def exclude_local_path(source: Path, destination: Path) -> None:
    relative = destination.relative_to(source).as_posix()
    raw = run_output(["git", "rev-parse", "--git-path", "info/exclude"], source)
    exclude = source / raw
    content = ""
    if os.path.lexists(exclude):
        if not stat.S_ISREG(exclude.lstat().st_mode):
            raise ValueError(f"Git exclude must be a regular file: {exclude}")
        content = exclude.read_text(encoding="utf-8")
    pattern = f"/{relative}"
    if pattern not in content.splitlines():
        exclude.parent.mkdir(parents=True, exist_ok=True)
        separator = "\n" if content and not content.endswith("\n") else ""
        with exclude.open("a", encoding="utf-8") as output:
            output.write(f"{separator}{pattern}\n")


def install_binary(binary: Path, destination: Path) -> str:
    """Replace one entrypoint atomically; never expose a partially copied file."""
    require_regular_input(binary)
    validate_destination(destination)
    exclude_local_binary(destination)
    destination.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".xsec-native-", dir=destination.parent) as directory:
        staged = Path(directory) / destination.name
        shutil.copyfile(binary, staged)
        staged.chmod(EXECUTABLE_MODE)
        digest = sha256_file(staged)
        if digest != sha256_file(binary):
            raise ValueError(f"native binary changed during preparation: {binary}")
        validate_destination(destination)
        os.replace(staged, destination)
    if sha256_file(destination) != digest:
        raise ValueError(f"native binary changed after preparation: {destination}")
    return digest


def prepare(factory: Path) -> None:
    destinations = source_plan(factory)
    host, goos, goarch = local_go_host(factory)
    print(f"Building self-contained Go native development entrypoints for {host}", flush=True)
    with tempfile.TemporaryDirectory(prefix="xsec-dev-sidecars-") as staging_dir:
        binaries = build_go_sidecars(destinations, Path(staging_dir), goos=goos, goarch=goarch)
        if source_plan(factory) != destinations:
            raise ValueError("native source destinations changed during compilation")
        for plugin_id, binary in binaries.items():
            destination = destinations[plugin_id]
            digest = install_binary(binary, destination)
            print(f"Prepared {plugin_id}: {destination} sha256={digest}", flush=True)
    print("准备完成。请在开发工作台重新检查，再审核权限并接入。", flush=True)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--factory-root", type=Path, default=FACTORY_ROOT)
    args = parser.parse_args()
    prepare(args.factory_root.absolute())


if __name__ == "__main__":
    main()
