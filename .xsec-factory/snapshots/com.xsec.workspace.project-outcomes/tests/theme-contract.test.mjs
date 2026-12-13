// Theme contract for the frontend. It may read only the --xsec-* tokens Desktop pushes, every colour
// comes from a token, text never uses the fill token, and color-mix() appears only inside @supports so
// old WebViews fall back to the solid tokens.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "com.xsec.desktop/frontend/index.js"), "utf8");
const css = source.match(/const CSS=`([\s\S]*?)`;/)?.[1] ?? "";

// Theme keys Desktop pushes (xSecDesktop go/internal/app/webplugins.go, themeVars). Keep in step with the host.
const HOST_THEME_KEYS = new Set([
  "window-background", "content-surface", "bg-subtle", "bg-hover",
  "text-primary", "text-secondary", "text-accent", "accent",
  "border-default", "border-subtle", "status-error", "status-success", "status-warning",
  "radius-md", "radius-lg", "space-1", "space-2", "space-3", "space-4", "space-5", "space-6",
  "on-primary", "on-accent", "focus", "radius-control", "radius-panel", "radius-popover",
  "control-height", "motion-state", "motion-popover", "motion-panel",
  "font-size-base", "font-scale", "color-mode", "density", "reduced-motion",
  // Legacy names Desktop still pushes; the frontend does not read them.
  "reduce-motion", "ui-density", "ui-font-size",
]);
// Properties that paint a surface. The fill token may appear only in these, never in a text colour.
const FILL_PROPS = new Set(["background", "background-color", "background-image"]);

// Every "property: value" pair in the text, with comments removed.
function declarations(text) {
  const out = [];
  for (const chunk of text.replace(/\/\*[\s\S]*?\*\//g, "").split(/[;{}]/)) {
    const match = chunk.trim().match(/^(--?[a-z][a-z0-9-]*)\s*:\s*([\s\S]+)$/);
    if (match) out.push({ prop: match[1], value: match[2].trim() });
  }
  return out;
}

// The stylesheet with comments and every @supports block (balanced braces) removed.
function outsideSupports(text) {
  let out = text.replace(/\/\*[\s\S]*?\*\//g, "");
  for (let at = out.indexOf("@supports"); at !== -1; at = out.indexOf("@supports")) {
    let depth = 0;
    let end = out.indexOf("{", at);
    for (; end < out.length; end += 1) {
      if (out[end] === "{") depth += 1;
      if (out[end] === "}") {
        depth -= 1;
        if (depth === 0) break;
      }
    }
    out = out.slice(0, at) + out.slice(end + 1);
  }
  return out;
}

// Names read with var(--<prefix>…) that no declaration defines.
function undefinedReads(prefix) {
  const defined = new Set(declarations(css).map((d) => d.prop).filter((p) => p.startsWith(prefix)));
  const reads = new RegExp(`var\\(--(${prefix.slice(2)}[a-z0-9-]+)`, "g");
  return [...css.matchAll(reads)].map((m) => m[1]).filter((name) => !defined.has(`--${name}`));
}

test("the frontend reads only the theme tokens Desktop pushes, each with a fallback", () => {
  const keys = [...source.matchAll(/var\(--xsec-([a-z0-9-]+)/g)].map((m) => m[1]);
  assert.ok(keys.length > 0, "no --xsec-* token is read");
  for (const key of keys) assert.ok(HOST_THEME_KEYS.has(key), `--xsec-${key} is not a Desktop theme key`);
  assert.deepEqual(
    [...source.matchAll(/var\(--xsec-[a-z0-9-]+\s*\)/g)].map((m) => m[0]),
    [],
    "a host without this token must still get a colour, so every --xsec-* read needs a fallback",
  );
});

test("text-accent is a fill, never a text colour", () => {
  for (const { prop, value } of declarations(css)) {
    if (prop.startsWith("--")) continue;
    if (/var\(--(xsec-text-accent|ui-fill)\b/.test(value)) {
      assert.ok(FILL_PROPS.has(prop), `${prop}: ${value} paints text with the fill token`);
    }
  }
});

test("hard-coded hex colours stay in the default palette", () => {
  for (const { prop, value } of declarations(css)) {
    if (/#[0-9a-f]{3,8}\b/i.test(value)) {
      assert.ok(prop.startsWith("--d-"), `${prop}: ${value} hard-codes a colour outside the default palette`);
    }
  }
});

test("color-mix() appears only inside @supports, so old WebViews use the solid tokens", () => {
  assert.ok(css.includes("@supports (color: color-mix("), "the color-mix() rules need a @supports guard");
  assert.ok(!outsideSupports(css).includes("color-mix("), "color-mix() outside @supports breaks old WebViews");
});

test("no relative colour syntax and no external resources", () => {
  assert.ok(!css.includes("oklch(from"), "relative colour syntax is not supported by old WebViews");
  assert.doesNotMatch(css, /url\(|@import|@font-face/, "the frontend may not load fonts or other resources");
});

test("every --ui-* and --d-* read is defined", () => {
  assert.deepEqual(undefinedReads("--ui-"), []);
  assert.deepEqual(undefinedReads("--d-"), []);
});
