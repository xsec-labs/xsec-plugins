// Frontend checks that need no browser: one dependency-free file that reaches the host only through its
// request bridge, and a controller that can be created and disposed before anything is mounted.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const frontend = join(dirname(fileURLToPath(import.meta.url)), "..", "com.xsec.desktop", "frontend", "index.js");
const source = readFileSync(frontend, "utf8");

test("the frontend is one file with no imports and no UI framework", () => {
  assert.doesNotMatch(source, /^\s*import\s/m);
  assert.doesNotMatch(source, /\brequire\(/);
  assert.doesNotMatch(source, /\b(react|preact)\b/i);
});

test("data reaches the frontend only through the host request bridge", () => {
  for (const api of ["fetch(", "XMLHttpRequest", "WebSocket", "EventSource", "sendBeacon", "eval(", "new Function"]) {
    assert.ok(!source.includes(api), `${api} is not allowed in the frontend`);
  }
});

test("activate returns a controller that can be disposed before it is mounted", async () => {
  const { activate } = await import(pathToFileURL(frontend).href);
  const controller = activate({
    apiVersion: 1,
    context: { tool: { kind: "project-outcomes" }, workspace: {} },
    request: async () => ({ items: [] }),
  });
  assert.deepEqual(Object.keys(controller).sort(), ["dispose", "mount", "update"]);
  assert.doesNotThrow(() => controller.dispose());
});
