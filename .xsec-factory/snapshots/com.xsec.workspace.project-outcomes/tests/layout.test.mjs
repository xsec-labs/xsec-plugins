// Browser layout check. Renders the frontend in headless Chrome, in light and dark themes, at 1440, 880,
// 560 and 320 px, for the project list and for an outcome detail. It fails on sideways scrolling, a squeezed
// title, overlapping bar items, colours that do not follow the host tokens, or any console error.
// Needs Chrome: set CHROME_PATH, or put google-chrome or chromium on PATH. XSEC_SCREENSHOT_DIR keeps the PNGs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { EventEmitter } from "node:events";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const WIDTHS = [1440, 880, 560, 320];
const VIEWS = ["list", "detail"];
const HEIGHT = 720;
const ICON_ONLY_WIDTH = 560;
const CHROME_NAMES = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser"];
const SCREENSHOT_DIR = process.env.XSEC_SCREENSHOT_DIR;
const TYPES = { ".html": "text/html; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".js": "text/javascript; charset=utf-8" };

// Host theme tokens as Desktop pushes them (#rrggbb colours, px radii). Fixtures for the layout harness.
const TOKENS = {
  light: {
    "content-surface": "#ffffff", "bg-subtle": "#f3f3f5", "bg-hover": "#e8e8ec",
    "text-primary": "#18181b", "text-secondary": "#62626b", accent: "#0169cc", "text-accent": "#0169cc",
    "border-subtle": "#e4e4e8", "status-error": "#b42318", "status-success": "#187344", "status-warning": "#8a5700",
    "radius-md": "8px", "radius-lg": "12px",
  },
  dark: {
    "content-surface": "#19191c", "bg-subtle": "#232327", "bg-hover": "#2d2d33",
    "text-primary": "#f4f4f5", "text-secondary": "#a1a1aa", accent: "#5aa9ff", "text-accent": "#0169cc",
    "border-subtle": "#2c2c31", "status-error": "#ff938a", "status-success": "#7ad6a0", "status-warning": "#e9bd70",
    "radius-md": "8px", "radius-lg": "12px",
  },
};

const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  for (const dir of (process.env.PATH ?? "").split(":")) {
    for (const name of CHROME_NAMES) {
      const candidate = join(dir, name);
      if (existsSync(candidate)) return candidate;
    }
  }
  throw new Error("Chrome not found: set CHROME_PATH to a Chrome or Chromium binary");
}

function startServer() {
  const files = new Map([
    ["/", join(root, "tests/layout/harness.html")],
    ["/fixtures.mjs", join(root, "tests/layout/fixtures.mjs")],
    ["/frontend/index.js", join(root, "com.xsec.desktop/frontend/index.js")],
  ]);
  const server = createServer(async (request, response) => {
    const file = files.get(new URL(request.url, "http://127.0.0.1").pathname);
    if (!file) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
    response.end(await readFile(file));
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

// Minimal DevTools client over the Node WebSocket global: request/response by id, events by method.
function devtools(socket) {
  const events = new EventEmitter();
  const waiting = new Map();
  let nextId = 0;
  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id === undefined) {
      events.emit(message.method, message.params);
      return;
    }
    const pending = waiting.get(message.id);
    waiting.delete(message.id);
    if (message.error) pending.reject(new Error(`${pending.method}: ${message.error.message}`));
    else pending.resolve(message.result);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      waiting.set(id, { resolve, reject, method });
      socket.send(JSON.stringify({ id, method, params }));
    });
  return { send, events };
}

async function launchChrome(binary) {
  const profile = await mkdtemp(join(process.env.TMPDIR || tmpdir(), "xsec-layout-"));
  const chrome = spawn(binary, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
    "--no-default-browser-check", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let stderr = "";
  chrome.stderr.on("data", (chunk) => {
    stderr += chunk;
  });
  const exited = new Promise((resolve) => chrome.once("exit", resolve));
  const portFile = join(profile, "DevToolsActivePort");
  let port = 0;
  for (let attempt = 0; attempt < 200 && !port; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    if (existsSync(portFile)) port = Number((await readFile(portFile, "utf8")).split("\n")[0]);
  }
  if (!port) {
    chrome.kill();
    throw new Error(`Chrome did not expose DevTools: ${stderr.slice(-500)}`);
  }
  let page;
  for (let attempt = 0; attempt < 50 && !page; attempt += 1) {
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    page = targets.find((target) => target.type === "page");
    if (!page) await new Promise((resolve) => setTimeout(resolve, 100));
  }
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", () => reject(new Error("DevTools socket failed")), { once: true });
  });
  return { chrome, socket, profile, exited, cdp: devtools(socket) };
}

async function evaluate(cdp, expression) {
  const { result, exceptionDetails } = await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

test("the frontend lays out in light and dark at 1440, 880, 560 and 320 px without overflow", async () => {
  const server = await startServer();
  const { port } = server.address();
  const browser = await launchChrome(findChrome());
  const { cdp } = browser;
  const consoleErrors = [];
  cdp.events.on("Runtime.exceptionThrown", ({ exceptionDetails }) => {
    consoleErrors.push(exceptionDetails.exception?.description ?? exceptionDetails.text);
  });
  cdp.events.on("Runtime.consoleAPICalled", ({ type, args }) => {
    if (type === "error") consoleErrors.push(args.map((arg) => arg.value ?? arg.description).join(" "));
  });
  cdp.events.on("Log.entryAdded", ({ entry }) => {
    if (entry.level === "error") consoleErrors.push(entry.text);
  });
  try {
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Log.enable");
    const loaded = new Promise((resolve) => cdp.events.once("Page.loadEventFired", resolve));
    await cdp.send("Page.navigate", { url: `http://127.0.0.1:${port}/` });
    await loaded;
    for (let attempt = 0; attempt < 100 && !(await evaluate(cdp, "typeof window.xsecLayout === 'object'")); attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    for (const theme of Object.keys(TOKENS)) {
      await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
      for (const width of WIDTHS) {
        await cdp.send("Emulation.setDeviceMetricsOverride", { width, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
        for (const view of VIEWS) {
          const label = `${theme} ${width}px ${view}`;
          consoleErrors.length = 0;
          await evaluate(cdp, `window.xsecLayout.render(${JSON.stringify(view)}, ${JSON.stringify(TOKENS[theme])})`);
          const m = await evaluate(cdp, "window.xsecLayout.measure()");

          assert.ok(m.pageWidth <= m.viewport, `${label}: the page scrolls sideways (${m.pageWidth}px wider than ${m.viewport}px)`);
          assert.deepEqual(m.overflow, [], `${label}: boxes overflow their width`);
          assert.deepEqual(m.overlaps, [], `${label}: bar items overlap`);
          assert.equal(m.background, rgb(TOKENS[theme]["content-surface"]), `${label}: the surface ignores the host token`);
          if (view === "list") {
            assert.equal(m.title?.text, "项目成果", `${label}: the plugin draws its own list title`);
            assert.equal(m.title.squeezed, false, `${label}: the title is squeezed`);
            assert.equal(m.title.color, rgb(TOKENS[theme]["text-primary"]), `${label}: the title ignores the host text token`);
          } else {
            assert.equal(m.crumb?.text, "项目成果", `${label}: the detail crumb lost the plugin title`);
            assert.equal(m.crumb.squeezed, false, `${label}: the crumb title is squeezed`);
            assert.equal(m.crumb.color, rgb(TOKENS[theme]["text-secondary"]), `${label}: the crumb ignores the host text token`);
            assert.equal(m.cta?.labelVisible, width > ICON_ONLY_WIDTH, `${label}: CTA label visibility`);
            if (width <= ICON_ONLY_WIDTH) assert.equal(m.cta.width, 28, `${label}: the icon-only CTA is not 28px wide`);
            else assert.ok(m.cta.width > 28, `${label}: the CTA lost its label`);
          }
          if (SCREENSHOT_DIR) {
            const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
            await writeFile(join(SCREENSHOT_DIR, `${theme}-${width}-${view}.png`), Buffer.from(data, "base64"));
          }
          assert.deepEqual(consoleErrors, [], `${label}: console errors`);
        }
      }
    }
  } finally {
    browser.socket.close();
    browser.chrome.kill();
    // Wait for Chrome to release the profile before deleting it, so cleanup cannot hide the test result.
    await Promise.race([browser.exited, new Promise((resolve) => setTimeout(resolve, 5000))]);
    server.close();
    await rm(browser.profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});
