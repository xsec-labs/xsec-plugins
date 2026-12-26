"""Runtime file collection, staging, and deterministic ZIP writer."""

from __future__ import annotations

from contextlib import contextmanager
import os
from pathlib import Path, PurePosixPath
import shutil
import stat
import tempfile
from typing import Iterator, Sequence
import zipfile

from archive_safety import inspect_archive
from marketplace_models import (
    EXECUTABLE_FILE_MODE,
    MAX_PACKAGE_ARCHIVE_BYTES,
    REGULAR_FILE_MODE,
    SHA256_PREFIX_LENGTH,
    ZIP_CREATE_SYSTEM_UNIX,
    ZIP_FIXED_TIMESTAMP,
    is_runtime_excluded_path,
    sha256_file,
    validate_portable_relative_path,
)
from native_sidecars import (
    NativeSidecarRecipe,
    NativeTarget,
    PackedRuntimeInput,
    archive_path_for,
    install_packed_runtime,
    packed_runtime_directory,
    rewrite_mcp_command,
    write_binary_analysis_release_sbom,
)


def collect_runtime_files(source_dir: Path, *, recipe: NativeSidecarRecipe | None) -> list[Path]:
    """Return sorted runtime-only regular files excluding dev/test/source paths."""

    root = source_dir.resolve(strict=True)
    reserved = _reserved_native_paths(recipe)
    files: list[Path] = []
    seen_casefold: set[str] = set()
    for current, dirnames, filenames in os.walk(root, topdown=True, followlinks=False):
        current_path = Path(current)
        dirnames[:] = sorted(d for d in dirnames if not _skip_dir(current_path, root=root, dirname=d))
        for name in sorted(filenames):
            _append_runtime_file(current_path / name, root=root, reserved=reserved, seen=seen_casefold, out=files)
    return files


def _skip_dir(current_path: Path, *, root: Path, dirname: str) -> bool:
    candidate = current_path / dirname
    rel = PurePosixPath(candidate.relative_to(root).as_posix())
    if candidate.is_symlink():
        if is_runtime_excluded_path(rel):
            return True
        raise ValueError(f"source directory contains symlink: {rel}")
    return is_runtime_excluded_path(rel)


def _append_runtime_file(
    candidate: Path,
    *,
    root: Path,
    reserved: frozenset[str],
    seen: set[str],
    out: list[Path],
) -> None:
    rel = PurePosixPath(candidate.relative_to(root).as_posix())
    if is_runtime_excluded_path(rel):
        return
    metadata = candidate.lstat()
    if stat.S_ISLNK(metadata.st_mode) or not stat.S_ISREG(metadata.st_mode):
        raise ValueError(f"runtime package contains non-regular file or symlink: {rel}")
    normalized = validate_portable_relative_path(rel.as_posix()).as_posix()
    if normalized in reserved or any(normalized.startswith(f"{item}/") for item in reserved):
        raise ValueError(f"source tree must not pre-bundle protected native path: {normalized}")
    folded = normalized.casefold()
    if folded in seen:
        raise ValueError(f"case-colliding path in source tree: {normalized}")
    seen.add(folded)
    out.append(candidate)


def _reserved_native_paths(recipe: NativeSidecarRecipe | None) -> frozenset[str]:
    if recipe is None:
        return frozenset()
    reserved = {archive_path_for(recipe, target).as_posix() for target in recipe.targets}
    reserved.add(recipe.archive_path.as_posix())
    if recipe.requires_packed_runtime:
        reserved.add(packed_runtime_directory(recipe).as_posix())
    return frozenset(reserved)


@contextmanager
def stage_files(source_dir: Path, files: Sequence[Path]) -> Iterator[Path]:
    root = source_dir.resolve(strict=True)
    with tempfile.TemporaryDirectory(prefix="xsec-pkg-") as temp:
        staging = Path(temp)
        for source in files:
            dest = staging / source.relative_to(root)
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, dest)
        yield staging


@contextmanager
def stage_native_target(
    source_dir: Path,
    files: Sequence[Path],
    *,
    recipe: NativeSidecarRecipe,
    target: NativeTarget,
    binary: Path,
    runtime: PackedRuntimeInput | None,
) -> Iterator[Path]:
    with stage_files(source_dir, files) as staging:
        dest_bin = staging / archive_path_for(recipe, target)
        dest_bin.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(binary, dest_bin)
        dest_bin.chmod(0o755)
        if runtime is not None:
            install_packed_runtime(staging, recipe, target, runtime)
            if recipe.packed_runtime_kind == "binary-engine":
                write_binary_analysis_release_sbom(staging, runtime.root, target)
        rewrite_mcp_command(staging, recipe, target)
        yield staging


def write_deterministic_zip(
    staging_dir: Path,
    destination: Path,
    *,
    runtime_dir_name: str | None = None,
) -> str:
    files = sorted(
        (path for path in staging_dir.rglob("*") if path.is_file() and not path.is_symlink()),
        key=lambda item: item.relative_to(staging_dir).as_posix(),
    )
    runtime_root = (staging_dir / runtime_dir_name) if runtime_dir_name is not None else None
    with zipfile.ZipFile(destination, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
        for path in files:
            _write_zip_member(archive, staging_dir=staging_dir, path=path, runtime_root=runtime_root)
    if destination.stat().st_size > MAX_PACKAGE_ARCHIVE_BYTES:
        destination.unlink()
        raise ValueError(f"archive exceeds {MAX_PACKAGE_ARCHIVE_BYTES} bytes: {destination.name}")
    return sha256_file(destination)


def _write_zip_member(
    archive: zipfile.ZipFile, *, staging_dir: Path, path: Path, runtime_root: Path | None
) -> None:
    rel = validate_portable_relative_path(path.relative_to(staging_dir).as_posix()).as_posix()
    info = zipfile.ZipInfo(rel)
    info.date_time = ZIP_FIXED_TIMESTAMP
    info.compress_type = zipfile.ZIP_DEFLATED
    info.create_system = ZIP_CREATE_SYSTEM_UNIX
    mode = EXECUTABLE_FILE_MODE if path.stat().st_mode & 0o111 else REGULAR_FILE_MODE
    info.external_attr = mode << 16
    raw = path.read_bytes()
    in_runtime = runtime_root is not None and path.is_relative_to(runtime_root)
    if not in_runtime and b"\x00" not in raw:
        raw = raw.replace(b"\r\n", b"\n")
    archive.writestr(info, raw)


def emit_verified_archive(
    staging: Path,
    output_dir: Path,
    *,
    plugin_id: str,
    version: str,
    os_name: str,
    arch: str,
    runtime_dir_name: str | None = None,
    binary_sha256: str | None = None,
    runtime_manifest_sha256: str | None = None,
) -> dict[str, str]:
    """Write deterministic ZIP, name it by SHA-256 prefix, and verify with archive_safety."""

    temp_zip = output_dir / f".staging-{plugin_id}-{os_name}-{arch}.xsec-plugin"
    digest = write_deterministic_zip(staging, temp_zip, runtime_dir_name=runtime_dir_name)
    suffix = "" if os_name == "any" and arch == "any" else f"-{os_name}-{arch}"
    filename = f"{plugin_id}-{version}-sha256-{digest[:SHA256_PREFIX_LENGTH]}{suffix}.xsec-plugin"
    final_path = output_dir / filename
    os.replace(temp_zip, final_path)
    inspect_archive(
        final_path,
        plugin_id=plugin_id,
        version=version,
        os_name=os_name,
        arch=arch,
        expected_binary_sha256=binary_sha256,
        expected_runtime_manifest_sha256=runtime_manifest_sha256,
    )
    return {"os": os_name, "arch": arch, "filename": filename, "sha256": digest}
