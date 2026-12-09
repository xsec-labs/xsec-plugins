from __future__ import annotations

import io
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock


ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "scripts"
sys.path.insert(0, str(SCRIPTS))

import verify_source_ancestry as ancestry  # noqa: E402


def run_git(directory: Path, *arguments: str) -> str:
    completed = subprocess.run(
        [
            "git",
            "-c",
            "user.name=Test",
            "-c",
            "user.email=test@example.com",
            "-c",
            "commit.gpgsign=false",
            *arguments,
        ],
        cwd=directory,
        check=True,
        capture_output=True,
        text=True,
    )
    return completed.stdout.strip()


class VerifyRegisteredCommitTests(unittest.TestCase):
    def setUp(self) -> None:
        scratch = tempfile.TemporaryDirectory(prefix="source-ancestry-test-")
        self.addCleanup(scratch.cleanup)
        self.source = Path(scratch.name) / "source"
        self.source.mkdir()
        run_git(self.source, "init", "--quiet", "--initial-branch=main")
        # The helper fetches with --filter=blob:none; allow it so the test uses that path.
        run_git(self.source, "config", "uploadpack.allowFilter", "true")
        # The Beta commit is the first main commit; the live head sits on top of it.
        self.beta = self.commit("beta")
        self.head = self.commit("main advanced")

    def commit(self, message: str) -> str:
        run_git(self.source, "commit", "--quiet", "--allow-empty", "-m", message)
        return run_git(self.source, "rev-parse", "HEAD")

    def verify(self, *, head: str, registered: str, ref: str = "refs/heads/main") -> None:
        # Local paths need the "file" transport, which the workflows' https-only policy refuses.
        ancestry.verify_registered_commit(
            remote_url=str(self.source),
            ref=ref,
            head_sha=head,
            registered_sha=registered,
            allowed_protocols="file",
        )

    def test_accepts_a_registered_commit_that_is_an_ancestor_of_the_live_head(self) -> None:
        self.verify(head=self.head, registered=self.beta)

    def test_accepts_the_live_head_as_its_own_registered_commit(self) -> None:
        self.verify(head=self.head, registered=self.head)

    def test_rejects_a_commit_that_is_only_on_a_side_branch(self) -> None:
        run_git(self.source, "switch", "--quiet", "-c", "side", self.beta)
        side = self.commit("side only")
        run_git(self.source, "switch", "--quiet", "main")
        with self.assertRaisesRegex(ancestry.SourceAncestryError, "is not in the history of refs/heads/main"):
            self.verify(head=self.head, registered=side)

    def test_rejects_an_unknown_registered_commit(self) -> None:
        with self.assertRaisesRegex(ancestry.SourceAncestryError, "is not in the history"):
            self.verify(head=self.head, registered="0" * 40)

    def test_rejects_a_head_that_moved_after_it_was_read(self) -> None:
        # The caller read self.beta as the head, but the branch has advanced to self.head.
        with self.assertRaisesRegex(ancestry.SourceAncestryError, "no longer points at"):
            self.verify(head=self.beta, registered=self.beta)

    def test_rejects_a_ref_that_does_not_exist(self) -> None:
        with self.assertRaisesRegex(ancestry.SourceAncestryError, "could not fetch refs/heads/beta"):
            self.verify(head=self.head, registered=self.beta, ref="refs/heads/beta")

    def test_rejects_a_head_that_is_not_a_full_commit_identity(self) -> None:
        with self.assertRaisesRegex(ancestry.SourceAncestryError, "full lowercase 40-digit"):
            self.verify(head="main", registered=self.beta)


class CommandLineTests(unittest.TestCase):
    ARGUMENTS = ["https://github.com/example/plugin.git", "refs/heads/main", "a" * 40, "b" * 40]

    def test_exits_zero_and_hands_the_auth_header_over_through_the_environment(self) -> None:
        with mock.patch.dict(os.environ, {"SOURCE_GIT_AUTH_HEADER": "c2VjcmV0"}):
            with mock.patch.object(ancestry, "verify_registered_commit") as verify:
                status = ancestry.main(self.ARGUMENTS)
        self.assertEqual(status, 0)
        self.assertEqual(verify.call_args.kwargs["auth_header"], "c2VjcmV0")
        self.assertEqual(verify.call_args.kwargs["registered_sha"], "b" * 40)

    def test_exits_one_and_names_the_reason_on_stderr(self) -> None:
        failure = ancestry.SourceAncestryError("no longer points at head")
        with mock.patch.object(ancestry, "verify_registered_commit", side_effect=failure), mock.patch(
            "sys.stderr", new_callable=io.StringIO
        ) as stderr:
            status = ancestry.main(self.ARGUMENTS)
        self.assertEqual(status, 1)
        self.assertEqual(stderr.getvalue(), "source ancestry check failed: no longer points at head\n")


class GitEnvironmentTests(unittest.TestCase):
    def test_auth_header_reaches_git_only_as_a_config_value(self) -> None:
        with mock.patch.dict(os.environ, {"SOURCE_GIT_AUTH_HEADER": "c2VjcmV0"}):
            env = ancestry.git_environment(auth_header="c2VjcmV0", allowed_protocols="https")
        self.assertEqual(env["GIT_CONFIG_KEY_0"], "http.https://github.com/.extraheader")
        self.assertEqual(env["GIT_CONFIG_VALUE_0"], "AUTHORIZATION: basic c2VjcmV0")
        self.assertNotIn("SOURCE_GIT_AUTH_HEADER", env)
        self.assertEqual(env["GIT_ALLOW_PROTOCOL"], "https")
        self.assertEqual(env["GIT_TERMINAL_PROMPT"], "0")

    def test_anonymous_lookup_sends_no_extra_header(self) -> None:
        env = ancestry.git_environment(auth_header=None, allowed_protocols="https")
        self.assertNotIn("GIT_CONFIG_KEY_0", env)
        self.assertNotIn("GIT_CONFIG_COUNT", env)


if __name__ == "__main__":
    unittest.main()
