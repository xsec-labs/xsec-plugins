#!/usr/bin/env python3
"""Print a fresh, read-only GitHub App installation token.

An installation token expires one hour after it is minted. The release queue in
``release-plugins.yml`` runs longer than that, so it calls this helper right before
each API call that needs a token, instead of reusing a token minted when the job
started. The caller revokes each token after its single use.

The App private key comes from ``APP_PRIVATE_KEY`` and reaches ``openssl`` through
an inherited pipe: it is never written to disk or placed on a command line. stdout
carries only the token; progress and errors go to stderr.

Example, inside a step that has the App secrets in its environment:
    token="$(APP_ID="$DESKTOP_APP_ID" APP_PRIVATE_KEY="$DESKTOP_APP_KEY" python scripts/github_app_token.py --owner xsec-labs --repository xSecDesktop --permission contents=read)"
"""

from __future__ import annotations

import argparse
import base64
import http.client
import json
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Callable

DEFAULT_API_URL = "https://api.github.com"
API_VERSION = "2022-11-28"
REQUEST_TIMEOUT_SECONDS = 30
APP_ID_PATTERN = re.compile(r"[1-9][0-9]*")
NAME_PATTERN = re.compile(r"[A-Za-z0-9._-]+")
# A PEM RSA key is a few kilobytes. Staying under the pipe buffer means writing the
# key before openssl starts reading it cannot block.
MAX_PRIVATE_KEY_BYTES = 16 * 1024
# GitHub rejects an App JWT that is valid for more than ten minutes. The claims are
# backdated by a minute so that clock skew cannot make a fresh JWT look issued in the future.
JWT_BACKDATE_SECONDS = 60
JWT_LIFETIME_SECONDS = 540

Transport = Callable[[str, str, dict[str, str], bytes | None], tuple[int, bytes]]
Clock = Callable[[], float]


class AppTokenError(RuntimeError):
    """The token could not be minted. The message never contains a credential."""


@dataclass(frozen=True)
class InstallationToken:
    token: str
    expires_at: str


def urllib_transport(method: str, url: str, headers: dict[str, str], body: bytes | None) -> tuple[int, bytes]:
    request = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:  # noqa: S310 - https API host
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.read()
    except (OSError, http.client.HTTPException) as error:
        raise AppTokenError(f"{method} {url} failed: {error}") from None


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def sign_rs256(signing_input: bytes, private_key_pem: bytes) -> bytes:
    """Return the RS256 signature (RSASSA-PKCS1-v1_5 over SHA-256) of ``signing_input``."""

    if len(private_key_pem) > MAX_PRIVATE_KEY_BYTES or not private_key_pem.startswith(b"-----BEGIN "):
        raise AppTokenError("APP_PRIVATE_KEY is not a PEM private key.")
    key_read, key_write = os.pipe()
    try:
        pending = memoryview(private_key_pem)
        while pending:
            pending = pending[os.write(key_write, pending):]
    finally:
        os.close(key_write)
    try:
        result = subprocess.run(
            ["openssl", "dgst", "-sha256", "-sign", f"/dev/fd/{key_read}"],
            input=signing_input,
            capture_output=True,
            pass_fds=(key_read,),
            check=False,
        )
    except OSError as error:
        raise AppTokenError(f"openssl is not available: {error}") from None
    finally:
        os.close(key_read)
    if result.returncode != 0 or not result.stdout:
        reasons = result.stderr.decode("utf-8", "replace").strip().splitlines()
        raise AppTokenError(f"openssl could not sign the App JWT: {reasons[-1] if reasons else 'no output'}")
    return result.stdout


def app_jwt(app_id: str, private_key_pem: bytes, now: int) -> str:
    header = {"alg": "RS256", "typ": "JWT"}
    claims = {"iat": now - JWT_BACKDATE_SECONDS, "exp": now + JWT_LIFETIME_SECONDS, "iss": app_id}
    signing_input = ".".join(
        _b64url(json.dumps(part, separators=(",", ":")).encode("utf-8")) for part in (header, claims)
    ).encode("ascii")
    return f"{signing_input.decode('ascii')}.{_b64url(sign_rs256(signing_input, private_key_pem))}"


def _headers(authorization: str) -> dict[str, str]:
    return {
        "Accept": "application/vnd.github+json",
        "Authorization": authorization,
        "User-Agent": "github-app-token-helper",
        "X-GitHub-Api-Version": API_VERSION,
    }


def _error_message(data: bytes) -> str:
    try:
        message = json.loads(data).get("message")
    except (ValueError, AttributeError):
        message = None
    return str(message or "no message in the response")


def _call(transport: Transport, method: str, url: str, headers: dict[str, str], payload: dict | None = None) -> dict:
    body = None
    if payload is not None:
        body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        headers = {**headers, "Content-Type": "application/json"}
    status, data = transport(method, url, headers, body)
    if not 200 <= status < 300:
        raise AppTokenError(f"{method} {url} failed: HTTP {status}: {_error_message(data)}")
    return json.loads(data) if data else {}


def mint_installation_token(
    *,
    app_id: str,
    private_key_pem: bytes,
    owner: str,
    repositories: list[str],
    permissions: dict[str, str],
    api_url: str = DEFAULT_API_URL,
    transport: Transport = urllib_transport,
    clock: Clock = time.time,
) -> InstallationToken:
    """Mint a token for ``repositories`` of the organization ``owner``, limited to ``permissions``.

    The App installation is found through the first repository. Only read permissions are
    accepted. The caller should revoke the token with ``DELETE /installation/token`` once it
    has used it.
    """

    if not APP_ID_PATTERN.fullmatch(app_id):
        raise AppTokenError("the App ID must be a positive integer.")
    if not NAME_PATTERN.fullmatch(owner) or not repositories:
        raise AppTokenError("an organization and at least one repository are required.")
    if not all(NAME_PATTERN.fullmatch(name) for name in [*repositories, *permissions]):
        raise AppTokenError("repository and permission names may only use letters, digits, '.', '_' and '-'.")
    if not permissions or any(level != "read" for level in permissions.values()):
        raise AppTokenError("this helper mints read-only tokens: every permission must be 'read'.")

    app_headers = _headers(f"Bearer {app_jwt(app_id, private_key_pem, int(clock()))}")
    # The organization endpoint answered 404 for this App in run 49129791291, so the
    # installation is found through a repository instead. actions/create-github-app-token
    # does the same when a repository is named. The token request below fails if that
    # installation does not cover every repository in the list.
    repository = repositories[0]
    installation = _call(
        transport, "GET", f"{api_url}/repos/{owner}/{repository}/installation", app_headers
    )
    installation_id = installation.get("id")
    if not isinstance(installation_id, int):
        raise AppTokenError(f"GitHub reported no installation for {owner}/{repository}.")
    issued = _call(
        transport,
        "POST",
        f"{api_url}/app/installations/{installation_id}/access_tokens",
        app_headers,
        {"repositories": list(repositories), "permissions": dict(permissions)},
    )
    token = issued.get("token")
    if not isinstance(token, str) or not token:
        raise AppTokenError("GitHub returned no installation token.")
    return InstallationToken(token=token, expires_at=str(issued.get("expires_at", "")))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Print a fresh, read-only GitHub App installation token.")
    parser.add_argument("--owner", required=True, help="Organization that installs the App.")
    parser.add_argument("--repository", action="append", required=True, help="Repository the token may use (repeat).")
    parser.add_argument("--permission", action="append", required=True, metavar="NAME=read", help="Read permission to grant (repeat).")
    args = parser.parse_args(argv)

    permissions: dict[str, str] = {}
    for item in args.permission:
        name, _, level = item.partition("=")
        permissions[name] = level
    try:
        minted = mint_installation_token(
            app_id=os.environ.get("APP_ID", "").strip(),
            private_key_pem=(os.environ.get("APP_PRIVATE_KEY", "").strip() + "\n").encode("utf-8"),
            owner=args.owner,
            repositories=args.repository,
            permissions=permissions,
            api_url=(os.environ.get("GITHUB_API_URL") or DEFAULT_API_URL).rstrip("/"),
        )
    except AppTokenError as error:
        print(f"github_app_token: {error}", file=sys.stderr)
        return 1
    print(
        f"github_app_token: minted a read-only token for {args.owner}; it expires {minted.expires_at}.",
        file=sys.stderr,
    )
    print(minted.token)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
