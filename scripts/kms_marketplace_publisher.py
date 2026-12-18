#!/usr/bin/env python3
"""Historical KMS JWS sidecar schema and Ed25519 verification helpers.

Marketplace KMS/JWS signing was retired on 2026-09-20.  This module retains
only the fixed-path document descriptors and pinned-issuer Ed25519 sidecar
verification helpers imported by Factory validation scripts for historical
records.
"""

from __future__ import annotations

import base64
from functools import cache
import hashlib
import json
import os
import re
import shutil
import subprocess
import time
from dataclasses import dataclass
from pathlib import Path, PurePosixPath
from typing import Mapping
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener

from build_market import SNAPSHOT_ROOT_RELATIVE_PATH, WINDOWS_RESERVED_DEVICE_NAMES


ROOT = Path(__file__).resolve().parents[1]
MARKETPLACE_INDEX_SUBJECT = ".agents/plugins/marketplace.json"
MARKETPLACE_INDEX_PURPOSE = "xsec.plugin-marketplace.index"
OFFICIAL_PUBLICATIONS_RELATIVE_PATH = Path(".xsec-factory") / "official-publications"
OFFICIAL_PUBLICATION_PROOFS_RELATIVE_PATH = Path(".xsec-factory") / "official-publication-proofs"
OFFICIAL_ADOPTIONS_RELATIVE_PATH = Path(".xsec-factory") / "official-adoptions"
OFFICIAL_ADOPTION_PROOFS_RELATIVE_PATH = Path(".xsec-factory") / "official-adoption-proofs"
OFFICIAL_STATUSES_RELATIVE_PATH = Path(".xsec-factory") / "official-status"
OFFICIAL_STATUS_PROOFS_RELATIVE_PATH = Path(".xsec-factory") / "official-status-proofs"
# This document is not consumed by Desktop.  It binds the external source
# provenance kept by the Factory to the same protected OIDC/KMS publication
# boundary as the Marketplace index and release records.
OFFICIAL_PUBLICATION_PROVENANCE_PURPOSE = "xsec.plugin-marketplace.provenance"
# First-party adoptions are intentionally a different KMS purpose.  A
# provenance proof says that a source checkout produced a new Factory
# publication; an adoption proof says that a protected migration bound an
# already-published built-in snapshot/release history to its new source repo.
# Keeping the subjects and sidecars separate prevents either assertion from
# being replayed as the other.
OFFICIAL_ADOPTION_PROVENANCE_PURPOSE = "xsec.plugin-marketplace.first-party-adoption"
# A Factory status is user-visible but, unlike immutable release history, it
# includes the transient beta/main tuple that decides whether Desktop smoke
# may start.  Signing it under its own purpose prevents an unsigned status
# edit from turning a waiting Beta into a smoke request and prevents a status
# proof from being replayed as provenance or an adoption proof.
OFFICIAL_STATUS_PURPOSE = "xsec.plugin-marketplace.official-status"
OFFICIAL_MARKETPLACE_KMS_ISSUER_ID = "dc24288e-f77c-4c13-81a7-f649afbe7b73"
OFFICIAL_MARKETPLACE_KMS_ISSUER_URL = f"https://kms.vercel.com/{OFFICIAL_MARKETPLACE_KMS_ISSUER_ID}"
MAX_KMS_JWKS_BYTES = 256 * 1024
MAX_KMS_JWKS_KEYS = 32
MAX_KMS_JWS_SIGNING_INPUT_BYTES = 24 * 1024
PINNED_KMS_JWKS_URL = f"{OFFICIAL_MARKETPLACE_KMS_ISSUER_URL}/jwks.json"
GITHUB_SHA_PATTERN = re.compile(r"^[a-f0-9]{40}$")
BASE64URL_PATTERN = re.compile(r"^[A-Za-z0-9_-]+$")
OFFICIAL_PLUGIN_ID_PATTERN = re.compile(r"^[a-z0-9](?:[a-z0-9.-]{0,62}[a-z0-9])?$")

# This is deliberately a fixed built-in-only program.  The Factory already
# requires Node 24 for its source gate; using its platform Ed25519 primitive
# avoids adding an unpinned Python crypto dependency while keeping KMS key
# rotation in the issuer JWKS.  Untrusted sidecar values are supplied only as
# JSON on stdin, never interpolated into code, an argv item, or a shell.
NODE_ED25519_VERIFY_PROGRAM = r"""
import { createPublicKey, verify } from "node:crypto";
import { readFileSync } from "node:fs";

const request = JSON.parse(readFileSync(0, "utf8"));
const key = createPublicKey({
  key: { kty: "OKP", crv: "Ed25519", x: request.public_key_x },
  format: "jwk",
});
const valid = verify(
  null,
  Buffer.from(request.signing_input_b64, "base64"),
  key,
  Buffer.from(request.signature_b64, "base64"),
);
process.exitCode = valid ? 0 : 1;
"""


class MarketplaceKmsPublisherError(ValueError):
    """The broker or a generated sidecar violates the Desktop protocol."""


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):  # type: ignore[no-untyped-def]
        return None


@dataclass(frozen=True)
class MarketplaceDocument:
    purpose: str
    subject: str
    path: Path
    # Marketplace release/index sidecars live beside the document because
    # Desktop knows those locations. Factory provenance is internal metadata,
    # so its sidecar lives in a separate namespace to avoid filename aliasing
    # between a valid dotted plugin ID and a ``.sig.jws.json`` suffix.
    sidecar_path: Path | None = None


def fail(message: str) -> None:
    raise MarketplaceKmsPublisherError(message)


def stable_json(value: object) -> bytes:
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n").encode("utf-8")


def is_link(path: Path) -> bool:
    """Cover POSIX links and Windows directory junctions before reads/writes."""

    return path.is_symlink() or getattr(path, "is_junction", lambda: False)()


def canonical_base64url_decode(value: object, label: str) -> bytes:
    if not isinstance(value, str) or not BASE64URL_PATTERN.fullmatch(value) or len(value) % 4 == 1:
        fail(f"{label} must be unpadded canonical base64url")
    try:
        decoded = base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))
    except ValueError as error:
        raise MarketplaceKmsPublisherError(f"{label} is not valid base64url") from error
    if base64.urlsafe_b64encode(decoded).decode("ascii").rstrip("=") != value:
        fail(f"{label} must be canonical base64url")
    return decoded


def json_object(value: bytes | str, label: str) -> dict[str, object]:
    try:
        parsed = json.loads(value)
    except (TypeError, UnicodeDecodeError, json.JSONDecodeError) as error:
        raise MarketplaceKmsPublisherError(f"{label} is not valid JSON") from error
    if not isinstance(parsed, dict):
        fail(f"{label} must be a JSON object")
    return parsed


def exact_keys(value: Mapping[str, object], keys: set[str], label: str) -> None:
    if set(value) != keys:
        fail(f"{label} has an unsupported schema")


def required_string(value: Mapping[str, object], key: str, label: str) -> str:
    item = value.get(key)
    if not isinstance(item, str) or not item:
        fail(f"{label}.{key} must be a non-empty string")
    return item


def required_int(value: Mapping[str, object], key: str, label: str) -> int:
    item = value.get(key)
    if not isinstance(item, int) or isinstance(item, bool):
        fail(f"{label}.{key} must be an integer")
    return item


def safe_document_path(root: Path, subject: str, *, must_exist: bool) -> Path:
    path = PurePosixPath(subject)
    if (
        not subject
        or path.is_absolute()
        or not path.parts
        or any(part in {"", ".", ".."} or ":" in part for part in path.parts)
    ):
        fail(f"marketplace document subject is unsafe: {subject!r}")
    if is_link(root):
        fail(f"marketplace root must not be a symbolic link: {root}")
    root_resolved = root.resolve(strict=True)
    current = root
    for part in path.parts:
        current = current / part
        if is_link(current):
            fail(f"marketplace document must not traverse symbolic links: {subject}")
    try:
        resolved = current.resolve(strict=must_exist)
        resolved.relative_to(root_resolved)
    except (OSError, ValueError) as error:
        raise MarketplaceKmsPublisherError(f"marketplace document must remain below repository root: {subject}") from error
    if must_exist and not resolved.is_file():
        fail(f"marketplace document is unavailable: {subject}")
    return resolved


def canonical_plugin_subject(source_path: object) -> str:
    if not isinstance(source_path, str) or not source_path:
        fail("marketplace plugin source.path must be a non-empty string")
    path = PurePosixPath(source_path)
    if path.is_absolute() or not path.parts or any(part in {"", ".", ".."} or ":" in part for part in path.parts):
        fail("marketplace plugin source.path must remain below .xsec-factory/snapshots/")
    if tuple(path.parts[: len(SNAPSHOT_ROOT_RELATIVE_PATH.parts)]) != SNAPSHOT_ROOT_RELATIVE_PATH.parts:
        fail("marketplace plugin source.path must be below .xsec-factory/snapshots/")
    return "/".join(path.parts)


def official_publication_provenance_document(root: Path, plugin_id: str) -> MarketplaceDocument:
    """Return the one KMS document that authenticates Factory provenance.

    Keep the subject and sidecar location fixed independently of untrusted
    evidence contents.  The Cloud broker has a matching narrow allowlist, and
    the separate proof directory avoids turning one plugin ID into another
    plugin's adjacent sidecar filename.
    """

    if (
        not isinstance(plugin_id, str)
        or not OFFICIAL_PLUGIN_ID_PATTERN.fullmatch(plugin_id)
        or ".." in plugin_id
        or "--" in plugin_id
        or plugin_id.split(".", 1)[0].casefold() in WINDOWS_RESERVED_DEVICE_NAMES
    ):
        fail("official Factory provenance plugin ID is unsafe")
    subject = (OFFICIAL_PUBLICATIONS_RELATIVE_PATH / f"{plugin_id}.json").as_posix()
    proof_subject = (OFFICIAL_PUBLICATION_PROOFS_RELATIVE_PATH / f"{plugin_id}.json").as_posix()
    return MarketplaceDocument(
        OFFICIAL_PUBLICATION_PROVENANCE_PURPOSE,
        subject,
        safe_document_path(root, subject, must_exist=True),
        safe_document_path(root, proof_subject, must_exist=False),
    )


def official_publication_provenance_documents(root: Path) -> list[MarketplaceDocument]:
    """Enumerate only canonical Factory provenance documents for KMS signing."""

    publication_root = root / OFFICIAL_PUBLICATIONS_RELATIVE_PATH
    if not publication_root.exists():
        return []
    if is_link(publication_root) or not publication_root.is_dir():
        fail("official Factory provenance directory must be a regular directory")
    proof_root = root / OFFICIAL_PUBLICATION_PROOFS_RELATIVE_PATH
    if proof_root.exists() and (is_link(proof_root) or not proof_root.is_dir()):
        fail("official Factory provenance proof directory must be a regular directory")

    documents: list[MarketplaceDocument] = []
    for evidence in sorted(publication_root.iterdir(), key=lambda candidate: candidate.name):
        if is_link(evidence) or not evidence.is_file() or evidence.suffix != ".json":
            fail(f"official Factory provenance directory has an unsafe entry: {evidence.name}")
        plugin_id = evidence.name.removesuffix(".json")
        document = official_publication_provenance_document(root, plugin_id)
        # `safe_document_path` and the current directory entry must resolve
        # to the same regular file, otherwise a race or odd filesystem alias
        # could make KMS sign bytes other than those enumerated above.
        if document.path != evidence.resolve(strict=True):
            fail(f"official Factory provenance path does not match its subject: {evidence.name}")
        documents.append(document)
    return documents


def official_adoption_provenance_document(root: Path, plugin_id: str) -> MarketplaceDocument:
    """Return the fixed KMS document for a first-party migration proof."""

    if (
        not isinstance(plugin_id, str)
        or not OFFICIAL_PLUGIN_ID_PATTERN.fullmatch(plugin_id)
        or ".." in plugin_id
        or "--" in plugin_id
        or plugin_id.split(".", 1)[0].casefold() in WINDOWS_RESERVED_DEVICE_NAMES
    ):
        fail("official Factory adoption plugin ID is unsafe")
    subject = (OFFICIAL_ADOPTIONS_RELATIVE_PATH / f"{plugin_id}.json").as_posix()
    proof_subject = (OFFICIAL_ADOPTION_PROOFS_RELATIVE_PATH / f"{plugin_id}.json").as_posix()
    return MarketplaceDocument(
        OFFICIAL_ADOPTION_PROVENANCE_PURPOSE,
        subject,
        safe_document_path(root, subject, must_exist=True),
        safe_document_path(root, proof_subject, must_exist=False),
    )


def official_status_document(root: Path, plugin_id: str) -> MarketplaceDocument:
    """Return the fixed KMS document for one observable Factory status.

    Status is deliberately signed as a separate document instead of extending
    release provenance: it can change while the immutable release and its
    source evidence remain byte-identical during a registered-main recheck.
    """

    if (
        not isinstance(plugin_id, str)
        or not OFFICIAL_PLUGIN_ID_PATTERN.fullmatch(plugin_id)
        or ".." in plugin_id
        or "--" in plugin_id
        or plugin_id.split(".", 1)[0].casefold() in WINDOWS_RESERVED_DEVICE_NAMES
    ):
        fail("official Factory status plugin ID is unsafe")
    subject = (OFFICIAL_STATUSES_RELATIVE_PATH / f"{plugin_id}.json").as_posix()
    proof_subject = (OFFICIAL_STATUS_PROOFS_RELATIVE_PATH / f"{plugin_id}.json").as_posix()
    return MarketplaceDocument(
        OFFICIAL_STATUS_PURPOSE,
        subject,
        safe_document_path(root, subject, must_exist=True),
        safe_document_path(root, proof_subject, must_exist=False),
    )


def official_status_documents(root: Path) -> list[MarketplaceDocument]:
    """Enumerate only fixed-path Factory status documents for KMS signing."""

    status_root = root / OFFICIAL_STATUSES_RELATIVE_PATH
    proof_root = root / OFFICIAL_STATUS_PROOFS_RELATIVE_PATH
    if not status_root.exists():
        if proof_root.exists():
            if is_link(proof_root) or not proof_root.is_dir() or any(proof_root.iterdir()):
                fail("official Factory status proof directory has no status documents")
        return []
    if is_link(status_root) or not status_root.is_dir():
        fail("official Factory status directory must be a regular directory")
    if proof_root.exists() and (is_link(proof_root) or not proof_root.is_dir()):
        fail("official Factory status proof directory must be a regular directory")
    documents: list[MarketplaceDocument] = []
    status_names: set[str] = set()
    for status in sorted(status_root.iterdir(), key=lambda item: item.name):
        if is_link(status) or not status.is_file() or status.suffix != ".json":
            fail(f"official Factory status directory has an unsafe entry: {status.name}")
        status_names.add(status.name)
        plugin_id = status.name.removesuffix(".json")
        document = official_status_document(root, plugin_id)
        if document.path != status.resolve(strict=True):
            fail(f"official Factory status path does not match its subject: {status.name}")
        documents.append(document)
    if proof_root.exists():
        for proof in proof_root.iterdir():
            if is_link(proof) or not proof.is_file() or proof.suffix != ".json" or proof.name not in status_names:
                fail(f"official Factory status proof directory has an orphan or unsafe entry: {proof.name}")
    return documents


def marketplace_documents(root: Path) -> list[MarketplaceDocument]:
    index_path = safe_document_path(root, MARKETPLACE_INDEX_SUBJECT, must_exist=True)
    marketplace = json_object(index_path.read_bytes(), MARKETPLACE_INDEX_SUBJECT)
    plugins = marketplace.get("plugins")
    if not isinstance(plugins, list):
        fail("marketplace.json plugins must be a list")
    documents = [MarketplaceDocument(MARKETPLACE_INDEX_PURPOSE, MARKETPLACE_INDEX_SUBJECT, index_path)]
    subjects = {MARKETPLACE_INDEX_SUBJECT}
    for entry in plugins:
        if not isinstance(entry, dict):
            fail("marketplace.json plugins entries must be objects")
        source = entry.get("source")
        if not isinstance(source, dict):
            fail("marketplace plugin entry must contain source")
        plugin_root = canonical_plugin_subject(source.get("path"))
        subject = f"{plugin_root}/.xsec-market/releases.json"
        if subject in subjects:
            fail(f"marketplace release document is duplicated: {subject}")
        subjects.add(subject)
        documents.append(
            MarketplaceDocument(
                "xsec.plugin-marketplace.release",
                subject,
                safe_document_path(root, subject, must_exist=True),
            )
        )
    documents.extend(official_publication_provenance_documents(root))
    # Adoption proofs are intentionally absent here: the pending, unsigned
    # assertion must neither be signed nor fail validation.
    documents.extend(official_status_documents(root))
    return [documents[0], *sorted(documents[1:], key=lambda document: document.subject)]


def validate_sidecar(
    sidecar_bytes: bytes,
    document: MarketplaceDocument,
    source_revision: str,
    *,
    now: int | None = None,
) -> dict[str, object]:
    """Validate the exact non-cryptographic protocol enforced by Desktop.

    Signature verification itself is intentionally the Desktop smoke-test
    responsibility: it must use the KMS issuer's live JWKS.  This check catches
    malformed, replayed, cross-purpose, or wrongly bound broker output before
    it can enter the marketplace repository.
    """

    if not GITHUB_SHA_PATTERN.fullmatch(source_revision):
        fail("source revision must be a lowercase 40-character Git SHA")
    sidecar = json_object(sidecar_bytes, f"KMS sidecar for {document.subject}")
    exact_keys(sidecar, {"schema_version", "envelope_b64", "jws"}, "KMS sidecar")
    if required_int(sidecar, "schema_version", "KMS sidecar") != 1:
        fail("KMS sidecar schema_version must be 1")
    envelope_bytes = canonical_base64url_decode(sidecar.get("envelope_b64"), "KMS sidecar envelope_b64")
    envelope = json_object(envelope_bytes, "KMS document envelope")
    exact_keys(
        envelope,
        {"schema_version", "purpose", "subject", "content_sha256", "source_revision", "issued_at"},
        "KMS document envelope",
    )
    if required_int(envelope, "schema_version", "KMS document envelope") != 1:
        fail("KMS document envelope schema_version must be 1")
    if required_string(envelope, "purpose", "KMS document envelope") != document.purpose:
        fail("KMS document envelope purpose does not match the document")
    if required_string(envelope, "subject", "KMS document envelope") != document.subject:
        fail("KMS document envelope subject does not match the document")
    if required_string(envelope, "source_revision", "KMS document envelope") != source_revision:
        fail("KMS document envelope source revision does not match GitHub Actions SHA")
    digest = required_string(envelope, "content_sha256", "KMS document envelope")
    if not re.fullmatch(r"[a-f0-9]{64}", digest):
        fail("KMS document envelope content_sha256 must be lowercase SHA-256")
    if digest != hashlib.sha256(document.path.read_bytes()).hexdigest():
        fail("KMS document envelope digest does not match the exact document bytes")
    issued_at = required_int(envelope, "issued_at", "KMS document envelope")
    current_time = int(time.time()) if now is None else now
    if issued_at <= 0 or issued_at > current_time + 300:
        fail("KMS document envelope issued_at is implausible")

    jws = sidecar.get("jws")
    if not isinstance(jws, dict):
        fail("KMS sidecar jws must be an object")
    exact_keys(jws, {"protected", "payload", "signature"}, "KMS sidecar jws")
    protected = required_string(jws, "protected", "KMS sidecar jws")
    protected_header = json_object(canonical_base64url_decode(protected, "KMS JWS protected header"), "KMS JWS protected header")
    supported_header_parameters = {"alg", "kid", "b64", "crit", "typ", "iss"}
    unsupported_header_parameters = sorted(set(protected_header).difference(supported_header_parameters))
    if unsupported_header_parameters:
        # Parameter names are public JWS metadata, but keep the diagnostic
        # bounded and JSON-escaped so a malformed broker response cannot
        # inject untrusted text into an Actions log.
        rendered = ",".join(json.dumps(parameter, ensure_ascii=True) for parameter in unsupported_header_parameters[:16])
        suffix = ",..." if len(unsupported_header_parameters) > 16 else ""
        fail(f"KMS JWS protected header has unsupported parameters: {rendered}{suffix}")
    if protected_header.get("alg") != "EdDSA" or not isinstance(protected_header.get("kid"), str) or not protected_header["kid"]:
        fail("KMS JWS protected header must include EdDSA and kid")
    detached_payload = protected_header.get("b64") is False and protected_header.get("crit") == ["b64"]
    encoded_payload = (
        ("b64" not in protected_header or protected_header.get("b64") is True)
        and "crit" not in protected_header
    )
    if not detached_payload and not encoded_payload:
        fail("KMS JWS payload encoding must be standard base64url or RFC 7797 detached")
    typ = protected_header.get("typ")
    if "typ" in protected_header and typ != "application/xsec-signed-document+json":
        fail("KMS JWS protected header typ is unsupported")
    issuer = protected_header.get("iss")
    if "iss" in protected_header and issuer != OFFICIAL_MARKETPLACE_KMS_ISSUER_URL:
        fail("KMS JWS protected header issuer does not match the pinned marketplace issuer")
    if detached_payload and jws.get("payload") != "":
        fail("detached KMS JWS payload must be empty")
    if encoded_payload and jws.get("payload") != base64.urlsafe_b64encode(envelope_bytes).decode("ascii").rstrip("="):
        fail("base64url KMS JWS payload does not bind the signed envelope")
    if len(canonical_base64url_decode(required_string(jws, "signature", "KMS sidecar jws"), "KMS JWS signature")) != 64:
        fail("KMS JWS signature must contain an Ed25519 signature")
    return sidecar


def validate_historical_sidecar(
    sidecar_bytes: bytes,
    document: MarketplaceDocument,
    *,
    now: int | None = None,
) -> str:
    """Validate a retained sidecar using the revision embedded in its envelope.

    Marketplace documents in the active index are freshly signed by the current
    protected run. A withdrawn plugin's immutable release document is not in
    that index, so its retained sidecar must instead remain bound to the
    historical protected revision recorded in its own envelope.
    """

    sidecar = json_object(sidecar_bytes, f"KMS sidecar for {document.subject}")
    exact_keys(sidecar, {"schema_version", "envelope_b64", "jws"}, "KMS sidecar")
    envelope = json_object(
        canonical_base64url_decode(sidecar.get("envelope_b64"), "KMS sidecar envelope_b64"),
        "KMS document envelope",
    )
    exact_keys(
        envelope,
        {"schema_version", "purpose", "subject", "content_sha256", "source_revision", "issued_at"},
        "KMS document envelope",
    )
    source_revision = required_string(envelope, "source_revision", "KMS document envelope")
    validate_sidecar(sidecar_bytes, document, source_revision, now=now)
    return source_revision


def _download_pinned_issuer_jwks() -> bytes:
    """Fetch only the fixed official Marketplace issuer JWKS, without redirects."""

    request = Request(PINNED_KMS_JWKS_URL, headers={"Accept": "application/json"})
    try:
        with build_opener(NoRedirect()).open(request, timeout=15) as response:
            if response.status != 200 or response.geturl() != PINNED_KMS_JWKS_URL:
                fail("pinned KMS issuer JWKS returned an unexpected response")
            payload = response.read(MAX_KMS_JWKS_BYTES + 1)
    except HTTPError as error:
        raise MarketplaceKmsPublisherError("pinned KMS issuer JWKS is unavailable") from error
    except URLError as error:
        raise MarketplaceKmsPublisherError("pinned KMS issuer JWKS is unavailable") from error
    if len(payload) > MAX_KMS_JWKS_BYTES:
        fail("pinned KMS issuer JWKS exceeds the size limit")
    if not payload:
        fail("pinned KMS issuer JWKS is empty")
    return payload


@cache
def download_pinned_issuer_jwks() -> bytes:
    """Use one immutable issuer-key snapshot for the current verifier process."""

    return _download_pinned_issuer_jwks()


def pinned_issuer_ed25519_key(jwks_bytes: bytes, kid: str) -> str:
    """Resolve one strict Ed25519 signing key from the pinned issuer JWKS."""

    if not isinstance(kid, str) or not kid or len(kid) > 256:
        fail("KMS JWS protected header kid is invalid")
    if not jwks_bytes or len(jwks_bytes) > MAX_KMS_JWKS_BYTES:
        fail("pinned KMS issuer JWKS is empty or exceeds the size limit")
    jwks = json_object(jwks_bytes, "pinned KMS issuer JWKS")
    keys = jwks.get("keys")
    if not isinstance(keys, list) or not 1 <= len(keys) <= MAX_KMS_JWKS_KEYS:
        fail("pinned KMS issuer JWKS has an invalid key set")
    selected: Mapping[str, object] | None = None
    seen_kids: set[str] = set()
    for index, value in enumerate(keys):
        if not isinstance(value, dict):
            fail(f"pinned KMS issuer JWKS key {index} is invalid")
        key_id = value.get("kid")
        if not isinstance(key_id, str) or not key_id or len(key_id) > 256 or key_id in seen_kids:
            fail("pinned KMS issuer JWKS contains an invalid or duplicate key id")
        seen_kids.add(key_id)
        if key_id == kid:
            selected = value
    if selected is None:
        fail("KMS JWS key id is not published by the pinned issuer")
    if (
        selected.get("kty") != "OKP"
        or selected.get("crv") != "Ed25519"
        or selected.get("alg") != "EdDSA"
        or selected.get("use") != "sig"
    ):
        fail("KMS JWS key does not meet the pinned EdDSA signing-key requirements")
    key_x = selected.get("x")
    if not isinstance(key_x, str) or len(canonical_base64url_decode(key_x, "KMS JWK public key")) != 32:
        fail("KMS JWK public key must be a 32-byte Ed25519 key")
    return key_x


def historical_jws_verification_material(sidecar_bytes: bytes) -> tuple[str, bytes, bytes]:
    """Return the trusted-key selector and RFC 7515/7797 signing input."""

    sidecar = json_object(sidecar_bytes, "KMS sidecar")
    jws = sidecar.get("jws")
    if not isinstance(jws, dict):
        fail("KMS sidecar jws must be an object")
    protected = required_string(jws, "protected", "KMS sidecar jws")
    header = json_object(canonical_base64url_decode(protected, "KMS JWS protected header"), "KMS JWS protected header")
    kid = required_string(header, "kid", "KMS JWS protected header")
    envelope_bytes = canonical_base64url_decode(sidecar.get("envelope_b64"), "KMS sidecar envelope_b64")
    if header.get("b64") is False and header.get("crit") == ["b64"]:
        signing_payload = envelope_bytes
    else:
        signing_payload = required_string(jws, "payload", "KMS sidecar jws").encode("ascii")
    signature = canonical_base64url_decode(jws.get("signature"), "KMS JWS signature")
    signing_input = protected.encode("ascii") + b"." + signing_payload
    if len(signing_input) > MAX_KMS_JWS_SIGNING_INPUT_BYTES:
        fail("KMS JWS signing input exceeds the size limit")
    return kid, signing_input, signature


def verify_ed25519_signature_with_node(public_key_x: str, signing_input: bytes, signature: bytes) -> None:
    """Verify a bounded JWS input using Node's built-in Ed25519 implementation."""

    node = shutil.which("node")
    if node is None:
        fail("Node.js is required to verify the pinned KMS JWS signature")
    request = stable_json(
        {
            "public_key_x": public_key_x,
            "signing_input_b64": base64.b64encode(signing_input).decode("ascii"),
            "signature_b64": base64.b64encode(signature).decode("ascii"),
        }
    )
    # Do not allow a caller-controlled NODE_OPTIONS/NODE_PATH preload to change
    # the result of this trust decision. The verifier imports only Node core
    # modules and accepts all untrusted values through stdin.
    environment = {
        key: value
        for key, value in os.environ.items()
        if key not in {"NODE_OPTIONS", "NODE_PATH", "NODE_REPL_HISTORY", "NODE_V8_COVERAGE"}
    }
    try:
        completed = subprocess.run(
            [node, "--input-type=module", "--eval", NODE_ED25519_VERIFY_PROGRAM],
            input=request,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            cwd=ROOT,
            env=environment,
            timeout=15,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        raise MarketplaceKmsPublisherError("pinned KMS JWS signature verification is unavailable") from error
    if completed.returncode != 0:
        fail("pinned KMS JWS signature verification failed")


def verify_historical_sidecar_signature(
    sidecar_bytes: bytes,
    document: MarketplaceDocument,
    *,
    now: int | None = None,
    jwks_bytes: bytes | None = None,
) -> str:
    """Validate and cryptographically verify a retained KMS document sidecar.

    Disabled plugins are deliberately absent from the active marketplace index,
    so Desktop does not reach their release sidecars during normal smoke tests.
    This helper therefore performs the same pinned-issuer key selection and
    Ed25519 verification before a retained release history can pass Factory
    validation. `jwks_bytes` exists only for deterministic unit tests; normal
    callers always download the fixed issuer endpoint.
    """

    source_revision = validate_historical_sidecar(sidecar_bytes, document, now=now)
    kid, signing_input, signature = historical_jws_verification_material(sidecar_bytes)
    public_key_x = pinned_issuer_ed25519_key(
        download_pinned_issuer_jwks() if jwks_bytes is None else jwks_bytes,
        kid,
    )
    verify_ed25519_signature_with_node(public_key_x, signing_input, signature)
    return source_revision


def sidecar_path_for(document: MarketplaceDocument) -> Path:
    """Resolve a document's fixed output location without trusting callers."""

    return document.sidecar_path if document.sidecar_path is not None else Path(f"{document.path}.sig.jws.json")
