from __future__ import annotations

import base64
import json
import os
import subprocess
import sys
import threading
import time
import unittest
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import github_app_token as helper  # noqa: E402

APP_ID = "424242"
OWNER = "xsec-labs"
REPO = "xSecDesktop"
INSTALLATION_ID = 9001
MAIN_SHA = "c" * 40
MINUTE = 60
HOUR = 60 * MINUTE
PLUGIN_RUN_SECONDS = 25 * MINUTE
API = "https://api.github.com"
HELPER = ROOT / "scripts" / "github_app_token.py"
WORKFLOW = ROOT / ".github" / "workflows" / "release-plugins.yml"


def run_openssl(args: list[str], stdin: bytes = b"") -> bytes:
    return subprocess.run(["openssl", *args], input=stdin, capture_output=True, check=True).stdout


PRIVATE_PEM = run_openssl(["genrsa", "2048"])
PUBLIC_PEM = run_openssl(["pkey", "-pubout"], PRIVATE_PEM)


def verify_rs256(public_pem: bytes, signing_input: bytes, signature: bytes) -> bool:
    """Check an RS256 signature with openssl. The key and signature go through pipes, not files."""

    key_read, key_write = os.pipe()
    sig_read, sig_write = os.pipe()
    try:
        os.write(key_write, public_pem)
        os.write(sig_write, signature)
    finally:
        os.close(key_write)
        os.close(sig_write)
    try:
        result = subprocess.run(
            ["openssl", "dgst", "-sha256", "-verify", f"/dev/fd/{key_read}", "-signature", f"/dev/fd/{sig_read}"],
            input=signing_input,
            capture_output=True,
            pass_fds=(key_read, sig_read),
            check=False,
        )
    finally:
        os.close(key_read)
        os.close(sig_read)
    return result.returncode == 0


def b64url_decode(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def json_bytes(value: object) -> bytes:
    return json.dumps(value).encode("utf-8")


def iso(seconds: float) -> str:
    return datetime.fromtimestamp(seconds, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class VirtualClock:
    def __init__(self) -> None:
        self.now = 1_800_000_000.0

    def __call__(self) -> float:
        return self.now

    def advance(self, seconds: float) -> None:
        self.now += seconds


class FakeGitHub:
    """The REST calls the helper and the release step make, with GitHub's rules for App tokens.

    An installation token works for one hour after it is minted, stops working once it
    is revoked, and only reaches the repositories and permissions it was minted with.
    App JWTs must be signed with the App's key and be valid at the current time.
    """

    def __init__(self, clock, public_pem: bytes = PUBLIC_PEM, *, installed: bool = True) -> None:
        self.clock = clock
        self.public_pem = public_pem
        self.installed = installed
        self.base = API
        self.tokens: dict[str, dict] = {}
        self.requests: list[tuple[str, str]] = []

    def __call__(self, method: str, url: str, headers: dict[str, str], body: bytes | None) -> tuple[int, bytes]:
        self.requests.append((method, url))
        authorization = next((value for key, value in headers.items() if key.lower() == "authorization"), "")
        path = url[len(self.base):]
        if method == "GET" and path == f"/orgs/{OWNER}/installation":
            # Run 49129791291 got 404 from this endpoint for the xsec-labs App, so the fake refuses it.
            if not self._valid_app_jwt(authorization):
                return rejected()
            return 404, json_bytes({"message": "Not Found"})
        if method == "GET" and path == f"/repos/{OWNER}/{REPO}/installation":
            if not self._valid_app_jwt(authorization):
                return rejected()
            if not self.installed:
                return 404, json_bytes({"message": "Not Found"})
            return 200, json_bytes({"id": INSTALLATION_ID})
        if method == "POST" and path == f"/app/installations/{INSTALLATION_ID}/access_tokens":
            if not self._valid_app_jwt(authorization):
                return rejected()
            request = json.loads(body or b"{}")
            token = f"ghs_fake{len(self.tokens) + 1:04d}"
            expires = self.clock() + HOUR
            self.tokens[token] = {
                "repositories": request["repositories"],
                "permissions": request["permissions"],
                "expires": expires,
                "revoked": False,
            }
            return 201, json_bytes({"token": token, "expires_at": iso(expires)})
        record = self._installation_token(authorization)
        if record is None:
            return rejected()
        if method == "DELETE" and path == "/installation/token":
            record["revoked"] = True
            return 204, b""
        if method == "GET" and path == f"/repos/{OWNER}/{REPO}/commits/main":
            if REPO not in record["repositories"] or record["permissions"].get("contents") != "read":
                return 404, json_bytes({"message": "Not Found"})
            return 200, json_bytes({"sha": MAIN_SHA})
        return 404, json_bytes({"message": "Not Found"})

    def _installation_token(self, authorization: str) -> dict | None:
        scheme, _, token = authorization.partition(" ")
        record = self.tokens.get(token) if scheme in ("token", "Bearer") else None
        if record is None or record["revoked"] or self.clock() >= record["expires"]:
            return None
        return record

    def _valid_app_jwt(self, authorization: str) -> bool:
        scheme, _, jwt = authorization.partition(" ")
        if scheme != "Bearer" or jwt.count(".") != 2:
            return False
        header_part, claims_part, signature_part = jwt.split(".")
        try:
            claims = json.loads(b64url_decode(claims_part))
        except ValueError:
            return False
        now = self.clock()
        return (
            verify_rs256(self.public_pem, f"{header_part}.{claims_part}".encode("ascii"), b64url_decode(signature_part))
            and claims.get("iss") == APP_ID
            and claims.get("iat", now + 1) <= now < claims.get("exp", 0)
            and claims.get("exp", now + 1) <= now + 10 * MINUTE
        )


def rejected() -> tuple[int, bytes]:
    return 401, json_bytes({"message": "Bad credentials"})


class MintTests(unittest.TestCase):
    def setUp(self) -> None:
        self.clock = VirtualClock()
        self.github = FakeGitHub(self.clock)

    def mint(self, **overrides) -> helper.InstallationToken:
        options = {
            "app_id": APP_ID,
            "private_key_pem": PRIVATE_PEM,
            "owner": OWNER,
            "repositories": [REPO],
            "permissions": {"contents": "read"},
            "api_url": API,
            "transport": self.github,
            "clock": self.clock,
        }
        options.update(overrides)
        return helper.mint_installation_token(**options)

    def lookup(self, token: str) -> int:
        """The Desktop main lookup that publish_once makes with a minted token."""

        return self.github("GET", f"{API}/repos/{OWNER}/{REPO}/commits/main", {"Authorization": f"token {token}"}, None)[0]

    def revoke(self, token: str) -> int:
        return self.github("DELETE", f"{API}/installation/token", {"Authorization": f"token {token}"}, None)[0]

    def test_minted_token_reads_the_desktop_main_commit(self) -> None:
        token = self.mint().token
        self.assertEqual(self.lookup(token), 200)
        self.assertEqual(self.github.tokens[token]["permissions"], {"contents": "read"})
        self.assertEqual(self.github.tokens[token]["repositories"], [REPO])

    def test_mint_uses_the_repository_installation_while_the_organization_endpoint_is_404(self) -> None:
        token = self.mint().token
        self.assertEqual(self.lookup(token), 200)
        self.assertIn(("GET", f"{API}/repos/{OWNER}/{REPO}/installation"), self.github.requests)
        self.assertNotIn(("GET", f"{API}/orgs/{OWNER}/installation"), self.github.requests)

    def test_queue_longer_than_an_hour_gets_a_new_token_for_each_plugin(self) -> None:
        start = self.clock()
        statuses, tokens = [], []
        for _plugin in range(5):
            token = self.mint().token
            tokens.append(token)
            statuses.append(self.lookup(token))
            self.assertEqual(self.revoke(token), 204)
            self.clock.advance(PLUGIN_RUN_SECONDS)
        self.assertGreater(self.clock() - start, HOUR)
        self.assertEqual(statuses, [200] * 5)
        self.assertEqual(len(set(tokens)), 5)
        self.assertTrue(all(self.github.tokens[token]["revoked"] for token in tokens))

    def test_token_minted_once_at_job_start_is_rejected_after_an_hour(self) -> None:
        token = self.mint().token
        statuses = []
        for _plugin in range(5):
            statuses.append(self.lookup(token))
            self.clock.advance(PLUGIN_RUN_SECONDS)
        self.assertEqual(statuses, [200, 200, 200, 401, 401])

    def test_revoked_token_is_rejected(self) -> None:
        token = self.mint().token
        self.assertEqual(self.revoke(token), 204)
        self.assertEqual(self.lookup(token), 401)

    def test_write_permission_is_refused_before_any_request(self) -> None:
        with self.assertRaisesRegex(helper.AppTokenError, "read-only"):
            self.mint(permissions={"contents": "write"})
        self.assertEqual(self.github.requests, [])

    def test_malformed_inputs_are_refused_before_any_request(self) -> None:
        cases = [
            {"app_id": "0"},
            {"app_id": "12a"},
            {"owner": "xsec labs"},
            {"repositories": []},
            {"repositories": ["org/repo"]},
            {"permissions": {}},
        ]
        for overrides in cases:
            with self.subTest(overrides=overrides), self.assertRaises(helper.AppTokenError):
                self.mint(**overrides)
        self.assertEqual(self.github.requests, [])

    def test_github_refusal_is_reported_without_a_token(self) -> None:
        self.github.installed = False
        with self.assertRaisesRegex(
            helper.AppTokenError,
            r"GET https://api\.github\.com/repos/xsec-labs/xSecDesktop/installation failed: HTTP 404: Not Found",
        ):
            self.mint()
        self.assertFalse(any(method == "POST" for method, _url in self.github.requests))

    def test_app_jwt_is_signed_with_the_app_key_and_fits_github_limits(self) -> None:
        now = 1_800_000_000
        jwt = helper.app_jwt(APP_ID, PRIVATE_PEM, now)
        header, claims, signature = jwt.split(".")
        signing_input = f"{header}.{claims}".encode("ascii")
        signature_bytes = b64url_decode(signature)
        self.assertTrue(verify_rs256(PUBLIC_PEM, signing_input, signature_bytes))
        other_private = run_openssl(["genrsa", "2048"])
        other_public = run_openssl(["pkey", "-pubout"], other_private)
        self.assertFalse(verify_rs256(other_public, signing_input, signature_bytes))
        payload = json.loads(b64url_decode(claims))
        self.assertEqual(payload["iss"], APP_ID)
        self.assertLessEqual(payload["iat"], now)
        self.assertLessEqual(payload["exp"], now + 10 * MINUTE)


class CommandLineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.github = FakeGitHub(time.time)
        handler = make_handler(cls.github)
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        cls.github.base = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.server.shutdown()
        cls.server.server_close()

    def run_cli(self, **overrides: str) -> subprocess.CompletedProcess[str]:
        environment = {
            "PATH": os.environ.get("PATH", ""),
            "APP_ID": APP_ID,
            "APP_PRIVATE_KEY": PRIVATE_PEM.decode("ascii"),
            "GITHUB_API_URL": self.github.base,
            **overrides,
        }
        return subprocess.run(
            [sys.executable, str(HELPER), "--owner", OWNER, "--repository", REPO, "--permission", "contents=read"],
            env=environment,
            capture_output=True,
            text=True,
            check=False,
            timeout=60,
        )

    def test_prints_only_the_token_on_stdout(self) -> None:
        result = self.run_cli()
        self.assertEqual(result.returncode, 0, result.stderr)
        token = result.stdout.strip()
        self.assertRegex(token, r"^ghs_fake[0-9]{4}$")
        self.assertEqual(result.stdout, token + "\n")
        self.assertIn("expires", result.stderr)
        self.assertNotIn(token, result.stderr)

    def test_non_pem_key_fails_without_stdout(self) -> None:
        result = self.run_cli(APP_PRIVATE_KEY="not a key")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stdout, "")
        self.assertIn("APP_PRIVATE_KEY", result.stderr)

    def test_unreadable_pem_fails_without_stdout(self) -> None:
        broken = "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----"
        result = self.run_cli(APP_PRIVATE_KEY=broken)
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stdout, "")
        self.assertIn("openssl could not sign", result.stderr)

    def test_missing_app_id_fails_without_stdout(self) -> None:
        result = self.run_cli(APP_ID="")
        self.assertEqual(result.returncode, 1)
        self.assertEqual(result.stdout, "")


def make_handler(github: FakeGitHub) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def _serve(self) -> None:
            length = int(self.headers.get("Content-Length") or 0)
            body = self.rfile.read(length) if length else None
            status, data = github(self.command, f"{github.base}{self.path}", dict(self.headers.items()), body)
            self.send_response(status)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        do_GET = do_POST = do_DELETE = _serve

        def log_message(self, format: str, *args: object) -> None:  # noqa: A002
            return

    return Handler


class ReleaseWorkflowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        workflow = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))
        cls.steps = workflow["jobs"]["release"]["steps"]
        cls.publish = next(step for step in cls.steps if step.get("name", "").startswith("Publish each pending plugin"))
        cls.script = cls.publish["run"]

    def test_no_desktop_token_is_minted_when_the_job_starts(self) -> None:
        minting_actions = [step for step in self.steps if str(step.get("uses", "")).startswith("actions/create-github-app-token")]
        self.assertEqual(minting_actions, [])
        self.assertNotIn("DESKTOP_TOKEN", self.publish.get("env", {}))
        self.assertEqual(
            self.publish["env"]["DESKTOP_APP_KEY"],
            "${{ secrets.XSEC_DESKTOP_SIDECAR_SOURCE_APP_PRIVATE_KEY }}",
        )

    def test_token_is_minted_then_revoked_around_the_desktop_lookup(self) -> None:
        publish_once = self.script.index("publish_once() {")
        mint = self.script.index("scripts/github_app_token.py", publish_once)
        lookup = self.script.index("repos/xsec-labs/xSecDesktop/commits/main", mint)
        revoke = self.script.index("/installation/token", lookup)
        self.assertLess(mint, lookup)
        self.assertLess(lookup, revoke)

    def test_publish_script_parses_as_bash(self) -> None:
        result = subprocess.run(["bash", "-n"], input=self.script, text=True, capture_output=True, check=False)
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == "__main__":
    unittest.main()
