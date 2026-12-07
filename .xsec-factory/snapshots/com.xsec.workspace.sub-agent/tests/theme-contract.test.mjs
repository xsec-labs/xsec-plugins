// The frontend may read only the theme tokens the Desktop Host pushes, and must keep text and focus colours on
// the accent or on-primary tokens. HOST_THEME_TOKENS follows go/internal/app/webplugins.go themeVars: change both together.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HOST_THEME_TOKENS = new Set([
  "window-background", "content-surface", "bg-subtle", "bg-hover",
  "text-primary", "text-secondary", "text-accent", "accent",
  "border-default", "border-subtle", "status-error", "status-success", "status-warning",
  "radius-md", "radius-lg", "radius-control", "radius-panel", "radius-popover",
  "space-1", "space-2", "space-3", "space-4", "space-5", "space-6",
  "on-primary", "on-accent", "focus", "control-height",
  "motion-state", "motion-popover", "motion-panel",
  "font-size-base", "font-scale", "color-mode", "density", "reduced-motion",
  // Legacy names that the asset-discovery frontend still reads.
  "ui-density", "ui-font-size", "reduce-motion",
]);

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "com.xsec.desktop/frontend/index.js"), "utf8");
const stylesheets = [...source.matchAll(/const (?:BASE_CSS|VIEW_CSS) = `([\s\S]*?)`;/gu)].map((match) => match[1]);

// Every `property: value` pair in the stylesheets. Selectors and at-rules come out with names the checks ignore.
function declarations() {
  return stylesheets.flatMap((css) =>
    css.replace(/[{}]/gu, ";").split(";").flatMap((piece) => {
      const colon = piece.indexOf(":");
      return colon === -1 ? [] : [{ property: piece.slice(0, colon).trim(), value: piece.slice(colon + 1).trim() }];
    }));
}

test("the stylesheets are found, so the checks below are not vacuous", () => {
  assert.equal(stylesheets.length, 2);
  assert.ok(declarations().length > 50);
});

test("the frontend reads only theme tokens the Desktop Host pushes", () => {
  const read = new Set([...source.matchAll(/--xsec-([a-z0-9-]+)/gu)].map((match) => match[1]));
  assert.ok(read.size > 0);
  assert.deepEqual([...read].filter((name) => !HOST_THEME_TOKENS.has(name)), []);
});

test("text-accent is a fill only: text, outlines and borders never read it", () => {
  const textLike = /^(?:color|outline|outline-color|border-color|stroke|fill|caret-color|--info)$/u;
  for (const { property, value } of declarations()) {
    if (!textLike.test(property)) continue;
    assert.doesNotMatch(value, /var\(--(?:primary|xsec-text-accent)[,)]/u, `${property}: ${value}`);
  }
});

test("relative-colour oklch(from …) is not used", () => {
  assert.doesNotMatch(source, /oklch\(\s*from\b/u);
});

test("colour-mix() tints sit behind a guard, with solid tokens declared before it for older WebViews", () => {
  const guard = source.indexOf("@supports (color:color-mix(");
  assert.notEqual(guard, -1, "the color-mix() tints are inside an @supports guard");
  assert.match(source.slice(0, guard), /--info:var\(--accent\);--hairline:var\(--border\);/u);
  assert.match(source.slice(guard), /--info:color-mix\(/u);
  assert.match(source.slice(guard), /--hairline:color-mix\(/u);
});

test("text colours come from tokens, not literal colours", () => {
  for (const { property, value } of declarations()) {
    if (property !== "color") continue;
    assert.doesNotMatch(value, /#[0-9a-f]{3,8}\b|\b(?:white|black)\b/iu, `${property}: ${value}`);
  }
});

test("text sizes are relative to the Host's base size, not absolute pixels", () => {
  for (const { property, value } of declarations()) {
    if (property !== "font" && property !== "font-size") continue;
    assert.doesNotMatch(value, /^\d+(?:\.\d+)?px\b/u, `${property}: ${value}`);
  }
});
