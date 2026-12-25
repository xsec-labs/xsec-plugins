import { execFileSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = new URL("../", import.meta.url);
const BUNDLE_PATH = new URL("com.xsec.desktop/frontend/index.js", ROOT);
const CHROME_START_TIMEOUT_MS = 15_000;
const CHROME_TARGET_WAIT_MS = 5_000;
const CHROME_KILL_GRACE_MS = 2_000;
const CDP_TIMEOUT_MS = 15_000;

const HARNESS_HTML = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>Recycle Harness</title></head>
<body>
<div id="mount"></div>
<script type="module">
  import { activate } from "/frontend.js";
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  window.__harness = {
    activate,
    sleep,
    async waitFor(predicate, label) {
      const start = Date.now();
      while (Date.now() - start < 5000) {
        const value = predicate();
        if (value) return value;
        await sleep(20);
      }
      throw new Error("Timed out waiting for: " + label);
    },
    setInput(el, value) {
      el.value = value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    },
    setSelect(el, value) {
      el.value = value;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    },
    createHost(context, restoredState) {
      const stateCalls = [];
      let current = restoredState;
      return {
        stateCalls,
        host: {
          context,
          request: (method, params) => window.__harness.rpc(method, params),
          onTheme: () => ({ dispose() {} }),
          getState: () => current,
          setState: (value, options) => {
            current = value;
            stateCalls.push({ value, dirty: Boolean(options && options.dirty) });
          },
        },
      };
    },
    async rpc(method, params) {
      const response = await fetch("/rpc", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ method, params }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "rpc failed");
      return payload.result;
    },
  };
  window.__harnessReady = true;
</script>
</body>
</html>`;

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  for (const command of ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"]) {
    try {
      const resolved = execFileSync("which", [command], { encoding: "utf8" }).trim();
      if (resolved) return resolved;
    } catch {
      // Try next executable in PATH.
    }
  }
  throw new Error("No real Chrome/Chromium binary found for headless browser tests");
}

export async function startLoopbackServer(handleRpc) {
  const bundleSource = await readFile(BUNDLE_PATH, "utf8");
  const server = http.createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/harness.html") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(HARNESS_HTML);
      return;
    }
    if (req.method === "GET" && req.url === "/frontend.js") {
      res.writeHead(200, { "content-type": "application/javascript; charset=utf-8" });
      res.end(bundleSource);
      return;
    }
    if (req.method === "POST" && req.url === "/rpc") {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      try {
        const { method, params } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ result: handleRpc(method, params ?? {}) }));
      } catch (error) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: String(error) }));
      }
      return;
    }
    res.writeHead(404);
    res.end("not found");
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    async close() {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

function waitForDevToolsPort(proc) {
  return new Promise((resolve, reject) => {
    let stderr = "";
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for Chrome DevTools: ${stderr}`)), CHROME_START_TIMEOUT_MS);
    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
      const match = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//.exec(stderr);
      if (match) { clearTimeout(timer); resolve(Number(match[1])); }
    });
    proc.once("exit", (code) => { clearTimeout(timer); reject(new Error(`Chrome exited early (${code}): ${stderr}`)); });
  });
}

async function waitForPageTarget(port) {
  const deadline = Date.now() + CHROME_TARGET_WAIT_MS;
  while (Date.now() < deadline) {
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const target = targets.find((entry) => entry.type === "page" && entry.webSocketDebuggerUrl);
    if (target) return target;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error("No page target found in Chrome DevTools");
}

function createCdpClient(socket) {
  let nextId = 0;
  const pending = new Map();
  const eventWaiters = new Map();
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(String(event.data));
    if (message.method && eventWaiters.has(message.method)) {
      const resolve = eventWaiters.get(message.method);
      eventWaiters.delete(message.method);
      resolve(message.params);
      return;
    }
    const waiter = pending.get(message.id);
    if (!waiter) return;
    pending.delete(message.id);
    if (message.error) waiter.reject(new Error(message.error.message));
    else waiter.resolve(message.result);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout on ${method}`)); }, CDP_TIMEOUT_MS);
    pending.set(id, {
      resolve: (value) => { clearTimeout(timer); resolve(value); },
      reject: (error) => { clearTimeout(timer); reject(error); },
    });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const waitForEvent = (method) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => { eventWaiters.delete(method); reject(new Error(`CDP event timeout: ${method}`)); }, CDP_TIMEOUT_MS);
    eventWaiters.set(method, (params) => { clearTimeout(timer); resolve(params); });
  });
  return { send, waitForEvent };
}

export async function launchChrome(url) {
  const userDataDir = await mkdtemp(join(tmpdir(), "xsec-ad-chrome-"));
  const proc = spawn(findChromeBinary(), [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--disable-crash-reporter", "--disable-breakpad", "--no-first-run", "--no-default-browser-check",
    "--remote-debugging-port=0", `--user-data-dir=${userDataDir}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"], detached: true });
  const killProcessGroup = (signal) => {
    try { process.kill(-proc.pid, signal); } catch { /* process group already exited */ }
    try { proc.kill(signal); } catch { /* process already exited */ }
  };
  const killChrome = async () => {
    proc.stderr?.destroy();
    if (proc.exitCode === null) {
      killProcessGroup("SIGTERM");
      await Promise.race([
        new Promise((resolve) => proc.once("exit", resolve)),
        new Promise((resolve) => setTimeout(() => { killProcessGroup("SIGKILL"); resolve(); }, CHROME_KILL_GRACE_MS)),
      ]);
    }
    killProcessGroup("SIGKILL");
    proc.unref();
    await rm(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  };
  try {
    const port = await waitForDevToolsPort(proc);
    const pageTarget = await waitForPageTarget(port);
    const socket = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", reject, { once: true });
    });
    const cdp = createCdpClient(socket);
    await cdp.send("Page.enable");
    const loaded = cdp.waitForEvent("Page.loadEventFired");
    await cdp.send("Page.navigate", { url });
    await loaded;
    const evaluate = async (expression) => {
      const result = await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
      }
      return result.result?.value;
    };
    await evaluate(`window.__harness.waitFor(() => window.__harnessReady, "harness ready")`);
    return {
      evaluate,
      async close() {
        try { socket.close(); } catch { /* already closed */ }
        await killChrome();
      },
    };
  } catch (error) {
    await killChrome();
    throw error;
  }
}
