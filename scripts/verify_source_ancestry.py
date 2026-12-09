#!/usr/bin/env python3
"""Check that a registered Beta commit belongs to a source branch's history.

The generated Marketplace freshness gates require the registered main gate SHA
to equal the live head of its source branch. A Beta source is only required to
be an ancestor of that head: once Beta and main are the same branch, a newer
main commit must not invalidate the Beta commit the candidate was built from.

Usage: verify_source_ancestry.py <repository-url> <ref> <head-sha> <registered-sha>

<head-sha> is the head the caller read from ls-remote. The branch is fetched
again and must still point there, so a branch that moved in between fails
closed. The read-only Source App header, when a final gate has one, is read from
SOURCE_GIT_AUTH_HEADER (base64 of x-access-token:<token>) and handed to git
through its environment, so it never appears on a command line.

Exit status: 0 when <registered-sha> is <head-sha> or one of its ancestors;
1 otherwise, with the reason on stderr.
"""

from __future__ import annotations

import argparse
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

SHA_PATTERN = re.compile(r"[0-9a-f]{40}")
REF_PATTERN = re.compile(r"refs/[A-Za-z0-9._/-]+")
FETCHED_REF = "refs/fetched/source"
PROXY_VARIABLES = frozenset({"HTTP_PROXY", "http_proxy", "HTTPS_PROXY", "https_proxy"})


class SourceAncestryError(Exception):
    """The registered commit is not provably part of the source head's history."""


def git_environment(*, auth_header: str | None, allowed_protocols: str) -> dict[str, str]:
    # Same sanitized environment as the workflow loops: no inherited GIT_*
    # configuration, proxy variables or system/global git config.
    env = {
        key: value
        for key, value in os.environ.items()
        if not key.startswith("GIT_") and key not in PROXY_VARIABLES and key != "SOURCE_GIT_AUTH_HEADER"
    }
    env.update(
        GIT_CONFIG_NOSYSTEM="1",
        GIT_CONFIG_GLOBAL="/dev/null",
        GIT_ALLOW_PROTOCOL=allowed_protocols,
        GIT_TERMINAL_PROMPT="0",
    )
    if auth_header:
        env.update(
            GIT_CONFIG_COUNT="1",
            GIT_CONFIG_KEY_0="http.https://github.com/.extraheader",
            GIT_CONFIG_VALUE_0=f"AUTHORIZATION: basic {auth_header}",
        )
    return env


def _git(arguments: list[str], *, cwd: Path, env: dict[str, str]) -> subprocess.CompletedProcess[str]:
    # Git must never read the caller's stdin: the workflow loop that runs this
    # script feeds its remaining source list through that stdin.
    return subprocess.run(
        ["git", "-c", "credential.helper=", "-c", "http.followRedirects=false", *arguments],
        cwd=cwd,
        env=env,
        check=False,
        stdin=subprocess.DEVNULL,
        capture_output=True,
        text=True,
    )


def verify_registered_commit(
    *,
    remote_url: str,
    ref: str,
    head_sha: str,
    registered_sha: str,
    auth_header: str | None = None,
    allowed_protocols: str = "https",
) -> None:
    if not SHA_PATTERN.fullmatch(head_sha) or not SHA_PATTERN.fullmatch(registered_sha):
        raise SourceAncestryError("commit identities must be full lowercase 40-digit SHA-1 values")
    if not REF_PATTERN.fullmatch(ref):
        raise SourceAncestryError(f"source ref {ref!r} is not a refs/ path")
    if not remote_url or remote_url.startswith("-"):
        raise SourceAncestryError("source URL must not be empty or start with '-'")
    env = git_environment(auth_header=auth_header, allowed_protocols=allowed_protocols)
    with tempfile.TemporaryDirectory(prefix="source-ancestry-") as scratch:
        repository = Path(scratch)
        if _git(["init", "--bare", "--quiet", "."], cwd=repository, env=env).returncode != 0:
            raise SourceAncestryError("could not create a scratch repository")
        # Commits and trees are enough to walk history; blobs are not needed.
        fetch = _git(
            ["fetch", "--quiet", "--no-tags", "--filter=blob:none", remote_url, f"+{ref}:{FETCHED_REF}"],
            cwd=repository,
            env=env,
        )
        if fetch.returncode != 0:
            raise SourceAncestryError(f"could not fetch {ref} from {remote_url}")
        fetched = _git(["rev-parse", "--verify", "--quiet", f"{FETCHED_REF}^{{commit}}"], cwd=repository, env=env)
        if fetched.stdout.strip() != head_sha:
            raise SourceAncestryError(f"{ref} no longer points at {head_sha}")
        # Only commits reachable from the fetched ref are present. A side-branch
        # commit or an unknown SHA is reported as outside that history, which
        # merge-base would otherwise report as "not a valid commit name".
        present = _git(["cat-file", "-e", f"{registered_sha}^{{commit}}"], cwd=repository, env=env)
        if present.returncode != 0:
            raise SourceAncestryError(f"registered commit {registered_sha} is not in the history of {ref} at {head_sha}")
        contained = _git(["merge-base", "--is-ancestor", registered_sha, head_sha], cwd=repository, env=env)
        if contained.returncode == 1:
            raise SourceAncestryError(f"registered commit {registered_sha} is not in the history of {ref} at {head_sha}")
        if contained.returncode != 0:
            raise SourceAncestryError(f"could not compare {registered_sha} with {head_sha}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Check a registered Beta commit against a source branch head.")
    parser.add_argument("remote_url")
    parser.add_argument("ref")
    parser.add_argument("head_sha")
    parser.add_argument("registered_sha")
    args = parser.parse_args(argv)
    try:
        verify_registered_commit(
            remote_url=args.remote_url,
            ref=args.ref,
            head_sha=args.head_sha,
            registered_sha=args.registered_sha,
            auth_header=os.environ.get("SOURCE_GIT_AUTH_HEADER") or None,
        )
    except SourceAncestryError as error:
        print(f"source ancestry check failed: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
