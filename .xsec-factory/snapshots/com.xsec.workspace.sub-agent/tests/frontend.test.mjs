// Pure helpers and the controller contract of the single-file frontend. These checks need no DOM.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  activate,
  formatDuration,
  formatRelative,
  formatTime,
  isTerminalStatus,
  sortObservers,
  statusMeta,
} from "../com.xsec.desktop/frontend/index.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "com.xsec.desktop/frontend/index.js"), "utf8");

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

test("statusMeta maps known statuses to a label, a tone and a sort rank", () => {
  assert.deepEqual(statusMeta("running"), ["运行中", "info", 0]);
  assert.deepEqual(statusMeta("failed"), ["运行失败", "danger", 2]);
  assert.deepEqual(statusMeta("done"), ["已完成", "success", 3]);
});

test("statusMeta keeps unknown statuses visible and falls back to 未知 when empty", () => {
  assert.deepEqual(statusMeta("mystery"), ["mystery", "neutral", 4]);
  assert.deepEqual(statusMeta(""), ["未知", "neutral", 4]);
});

test("only ended statuses are terminal", () => {
  for (const status of ["vuln", "failed", "done", "completed", "cancelled"]) {
    assert.equal(isTerminalStatus(status), true, status);
  }
  for (const status of ["running", "starting", "cancelling", "dispatched"]) {
    assert.equal(isTerminalStatus(status), false, status);
  }
});

test("sortObservers lists active rows first, newest first, and does not mutate its input", () => {
  const rows = [
    { id: "b", status: "done", updated_at: 300 },
    { id: "a", status: "running", updated_at: 100 },
    { id: "c", status: "running", updated_at: 200 },
    { id: "d", status: "failed", updated_at: 400 },
    { id: "e", status: "dispatched", updated_at: 50 },
  ];
  assert.deepEqual(sortObservers(rows).map((row) => row.id), ["c", "a", "e", "d", "b"]);
  assert.deepEqual(rows.map((row) => row.id), ["b", "a", "c", "d", "e"]);
});

test("sortObservers breaks ties on status and time by id, descending", () => {
  const rows = [
    { id: "c", status: "running", updated_at: 200 },
    { id: "z", status: "running", updated_at: 200 },
  ];
  assert.deepEqual(sortObservers(rows).map((row) => row.id), ["z", "c"]);
});

test("formatDuration reads epoch seconds or milliseconds and steps through seconds, minutes and hours", () => {
  assert.equal(formatDuration(null, null), "—");
  assert.equal(formatDuration(1_700_000_000, 1_700_000_042), "42 秒");
  assert.equal(formatDuration(1_700_000_000_000, 1_700_000_005_000), "5 秒");
  assert.equal(formatDuration(1_700_000_000, 1_700_000_125), "2 分 5 秒");
  assert.equal(formatDuration(1_700_000_000, 1_700_003_725), "1 小时 2 分");
  assert.equal(formatDuration(1_700_000_000, null, 1_700_000_090_000), "1 分 30 秒");
});

test("formatTime prints local time to the minute", () => {
  assert.equal(formatTime(new Date(2026, 0, 2, 15, 4).getTime()), "2026-01-02 15:04");
  assert.equal(formatTime(new Date(2026, 0, 2, 15, 4).getTime() / 1000), "2026-01-02 15:04");
  assert.equal(formatTime(0), "—");
});

test("formatRelative describes recent activity and shows the absolute time after two days", () => {
  const now = 1_700_000_000_000;
  assert.equal(formatRelative(now - 5 * SECOND, now), "刚刚");
  assert.equal(formatRelative(now - 30 * SECOND, now), "30 秒前");
  assert.equal(formatRelative(now - 5 * MINUTE, now), "5 分钟前");
  assert.equal(formatRelative(now - 3 * HOUR, now), "3 小时前");
  assert.equal(formatRelative(now - 2 * DAY, now), formatTime(now - 2 * DAY));
  assert.equal(formatRelative(null, now), "—");
});

test("activate returns a controller, and dispose releases the theme listener", async () => {
  let released = false;
  const controller = activate({
    request: async () => ({}),
    onTheme: () => ({ dispose: () => { released = true; } }),
  });
  assert.equal(typeof controller.mount, "function");
  assert.equal(typeof controller.update, "function");
  assert.equal(typeof controller.dispose, "function");
  await controller.dispose();
  assert.equal(released, true);
});

test("the frontend is one readable file with no imports", () => {
  assert.doesNotMatch(source, /^\s*import\s/mu);
  assert.doesNotMatch(source, /\breact\b/iu);
});
