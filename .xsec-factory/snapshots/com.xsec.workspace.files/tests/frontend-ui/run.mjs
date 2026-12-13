// 运行项目文件前端的浏览器检查：在 127.0.0.1 上提供 page.html、harness.js 和 frontend 模块，用无头 Chrome
// 逐个运行用例，有任一用例失败就以 1 退出。需要 Node 22 或更新版本，以及 Chrome 或 Chromium；CHROME_BIN 可指定路径。
//
//   node tests/frontend-ui/run.mjs [--frontend <path/to/index.js>] [--screenshots <dir>]
//
// --frontend 用另一份构建运行同样的检查。--screenshots 为截图用例写出 PNG：
// tree-<配色>-<宽度>.png（文件树，鼠标悬停在长文件名行上以显示添加按钮）和 preview-<配色>-<宽度>.png（打开了行评论）。
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const defaultFrontend = resolve(here, "../../com.xsec.desktop/frontend/index.js");
const VIEWPORT_HEIGHT = 900;
const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
];
const CONTENT_TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8" };

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

function parseArgs(argv) {
  const options = { frontend: defaultFrontend, screenshots: "" };
  for (let index = 0; index < argv.length; index += 2) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (value === undefined) throw new Error(`missing value for ${flag}`);
    if (flag === "--frontend") options.frontend = resolve(value);
    else if (flag === "--screenshots") options.screenshots = resolve(value);
    else throw new Error(`unknown argument: ${flag}`);
  }
  return options;
}

function findChrome() {
  const found = CHROME_CANDIDATES.find((candidate) => candidate && existsSync(candidate));
  if (!found) throw new Error("Chrome or Chromium not found; set CHROME_BIN to its path");
  return found;
}

function startServer(frontend) {
  const files = {
    "/page.html": join(here, "page.html"),
    "/harness.js": join(here, "harness.js"),
    "/frontend/index.js": frontend,
  };
  const server = createServer((request, response) => {
    const file = files[new URL(request.url, "http://127.0.0.1").pathname];
    if (!file) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": CONTENT_TYPES[extname(file)], "cache-control": "no-store" });
    response.end(readFileSync(file));
  });
  return new Promise((resolveStart) => server.listen(0, "127.0.0.1", () => resolveStart(server)));
}

async function launchChrome(chromePath, profile) {
  const child = spawn(chromePath, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage",
    "--no-first-run", "--no-default-browser-check", "--remote-debugging-port=0", "--remote-allow-origins=*",
    // 桌面鼠标环境：悬停与精细指针。DevTools 的 Emulation 不改这些媒体查询，只能用启动参数。
    "--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4",
    `--user-data-dir=${profile}`, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr = (stderr + chunk).slice(-1000);
  });
  const file = join(profile, "DevToolsActivePort");
  const deadline = Date.now() + 20000;
  for (;;) {
    if (existsSync(file)) {
      const [port, path] = readFileSync(file, "utf8").split("\n");
      if (port && path?.trim()) return { child, url: `ws://127.0.0.1:${port}${path.trim()}` };
    }
    if (child.exitCode !== null || Date.now() > deadline) {
      child.kill();
      throw new Error(`Chrome did not open a DevTools port: ${stderr.trim() || chromePath}`);
    }
    await sleep(100);
  }
}

// 返回 promise 的结果；超过 ms 毫秒则以 message 拒绝。计时器无论哪种结果都会被清除，不会让进程挂住。
function within(promise, ms, message) {
  let timer;
  const expired = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, expired]).finally(() => clearTimeout(timer));
}

// 停止 Chrome 并等它退出；忽略第一次信号时改用 SIGKILL。
async function stopChrome(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, "exit");
  child.kill();
  try {
    await within(exited, 5000, "Chrome did not exit");
  } catch {
    child.kill("SIGKILL");
    await exited;
  }
}

// Chrome 退出后仍可能短时间写入 profile，所以重试删除；始终失败时只警告，不改变检查结果。
async function removeProfile(profile) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      rmSync(profile, { recursive: true, force: true });
      return;
    } catch {
      await sleep(200);
    }
  }
  console.warn(`could not remove Chrome profile ${profile}`);
}

// 一个小的 DevTools 协议客户端：按 id 收发请求，并支持一次性等待事件。
function connect(url) {
  const ws = new WebSocket(url);
  const pending = new Map();
  const listeners = new Set();
  let nextId = 0;
  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id === undefined) {
      for (const listener of listeners) listener(message);
      return;
    }
    const call = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) call.reject(new Error(`${call.method}: ${message.error.message}`));
    else call.resolve(message.result);
  });
  return {
    opened: new Promise((resolveOpen, rejectOpen) => {
      ws.addEventListener("open", resolveOpen, { once: true });
      ws.addEventListener("error", () => rejectOpen(new Error("DevTools connection failed")), { once: true });
    }),
    send(method, params = {}, sessionId) {
      const id = ++nextId;
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
      return new Promise((resolveCall, rejectCall) => pending.set(id, { method, resolve: resolveCall, reject: rejectCall }));
    },
    nextEvent(method, sessionId) {
      return new Promise((resolveEvent) => {
        const listener = (message) => {
          if (message.method === method && message.sessionId === sessionId) {
            listeners.delete(listener);
            resolveEvent(message.params);
          }
        };
        listeners.add(listener);
      });
    },
    close() {
      ws.close();
    },
  };
}

async function evaluate(cdp, sessionId, expression) {
  const { result, exceptionDetails } = await cdp.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId);
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const chromePath = findChrome();
  const profile = mkdtempSync(join(tmpdir(), "files-frontend-ui-"));
  let server;
  let chrome;
  let cdp;
  let failures = 0;
  try {
    server = await startServer(options.frontend);
    const { port } = server.address();
    chrome = await launchChrome(chromePath, profile);
    cdp = connect(chrome.url);
    await cdp.opened;
    await cdp.send("Browser.setDownloadBehavior", { behavior: "deny" });
    const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
    await cdp.send("Page.enable", {}, sessionId);
    const loaded = cdp.nextEvent("Page.loadEventFired", sessionId);
    await cdp.send("Page.navigate", { url: `http://127.0.0.1:${port}/page.html` }, sessionId);
    await within(loaded, 20000, "test page did not load");

    const setScheme = (scheme) =>
      cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: scheme }] }, sessionId);
    const setViewport = (width) =>
      cdp.send("Emulation.setDeviceMetricsOverride", { width, height: VIEWPORT_HEIGHT, deviceScaleFactor: 1, mobile: false }, sessionId);

    const cases = await evaluate(cdp, sessionId, "window.filesFrontendTests.ready");
    if (options.screenshots) mkdirSync(options.screenshots, { recursive: true });
    for (const testCase of cases) {
      await setScheme(testCase.scheme);
      await setViewport(testCase.width);
      const result = await runCase(cdp, sessionId, testCase);
      if (result.ok) {
        console.log(`ok    ${result.name}`);
      } else {
        failures += 1;
        console.log(`FAIL  ${result.name}\n      ${result.error}`);
      }
      if (options.screenshots && testCase.shot) {
        if (result.hover) {
          await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: result.hover.x, y: result.hover.y }, sessionId);
          await sleep(200);
        }
        const height = await evaluate(cdp, sessionId, "Math.max(document.documentElement.scrollHeight, innerHeight)");
        const { data } = await cdp.send("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: true,
          clip: { x: 0, y: 0, width: testCase.width, height, scale: 1 },
        }, sessionId);
        const file = join(options.screenshots, `${testCase.shot}-${testCase.scheme}-${testCase.width}.png`);
        writeFileSync(file, Buffer.from(data, "base64"));
        console.log(`shot  ${file}`);
      }
    }
    console.log(`${cases.length - failures} of ${cases.length} checks passed`);
  } finally {
    cdp?.close();
    server?.closeAllConnections();
    server?.close();
    if (chrome) await stopChrome(chrome.child);
    await removeProfile(profile);
  }
  process.exitCode = failures ? 1 : 0;
}

// 单个用例最多等 60 秒；超时或页面抛错都记为该用例失败，不让整次运行挂住。
async function runCase(cdp, sessionId, testCase) {
  try {
    return await within(
      evaluate(cdp, sessionId, `window.filesFrontendTests.run(${JSON.stringify(testCase.name)})`),
      60000,
      "timed out after 60 s",
    );
  } catch (error) {
    return { name: testCase.name, ok: false, hover: null, error: error.message };
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
