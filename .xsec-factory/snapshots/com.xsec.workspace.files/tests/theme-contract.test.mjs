// Contract checks for the plugin's CSS. The plugin reads only the --xsec-* names Desktop pushes,
// keeps color-mix() inside @supports with a plain value in front of it, and never uses oklch().
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { styles } from "../frontend-src/styles.js";
import { themeStyles } from "../frontend-src/theme.js";

// The names go/internal/app/webplugins.go writes as --xsec-<name> (themeVars). Keep this list in step with the host.
const HOST_THEME_TOKENS = new Set([
  "window-background", "content-surface", "bg-subtle", "bg-hover", "text-primary", "text-secondary",
  "text-accent", "accent", "border-default", "border-subtle", "status-error", "status-success", "status-warning",
  "radius-md", "radius-lg", "radius-control", "radius-panel", "radius-popover", "control-height",
  "space-1", "space-2", "space-3", "space-4", "space-5", "space-6", "on-primary", "on-accent", "focus",
  "motion-state", "motion-popover", "motion-panel", "font-size-base", "font-scale", "color-mode", "density",
  "reduced-motion", "ui-density", "ui-font-size", "reduce-motion",
]);

const SUPPORTS = "@supports (color: color-mix(in srgb, red 50%, blue)) {";
const sourceDir = join(dirname(fileURLToPath(import.meta.url)), "..", "frontend-src");
const sources = readdirSync(sourceDir)
  .filter((name) => name.endsWith(".js"))
  .map((name) => ({ name, text: readFileSync(join(sourceDir, name), "utf8") }));

// Splits the theme CSS into the @supports block and the text on either side of it.
function supportsBlock(css) {
  const start = css.indexOf(SUPPORTS);
  assert.notEqual(start, -1, "theme.js has no @supports block for color-mix()");
  const closing = "\n}\n";
  const end = css.indexOf(closing, start) + closing.length;
  return { block: css.slice(start, end), before: css.slice(0, start), after: css.slice(end) };
}

test("the plugin reads only the --xsec-* tokens the host pushes", () => {
  for (const { name, text } of sources) {
    for (const [, token] of text.matchAll(/var\(--xsec-([a-z0-9-]+)/g)) {
      assert.ok(HOST_THEME_TOKENS.has(token), `${name} reads --xsec-${token}, which Desktop does not push`);
    }
  }
});

test("color-mix() appears only inside the @supports block", () => {
  const { block, before, after } = supportsBlock(themeStyles);
  assert.match(block, /color-mix\(/);
  assert.doesNotMatch(before + after, /color-mix\(/);
  assert.doesNotMatch(styles.slice(themeStyles.length), /color-mix\(/);
});

test("every derived token has a plain value in front of the @supports block", () => {
  const { block, before } = supportsBlock(themeStyles);
  const derived = [...block.matchAll(/(--ui-[a-z-]+):\s*color-mix\(/g)].map(([, name]) => name);
  assert.ok(derived.length > 0, "the @supports block defines no derived tokens");
  for (const name of derived) {
    assert.ok(before.includes(`${name}:`), `${name} needs a plain fallback before the @supports block`);
  }
});

test("every var(--ui-*) the views read is defined by the theme", () => {
  const defined = new Set([...themeStyles.matchAll(/(--ui-[a-z-]+):/g)].map(([, name]) => name));
  for (const [, name] of styles.matchAll(/var\((--ui-[a-z-]+)/g)) {
    assert.ok(defined.has(name), `${name} is read but the theme never defines it`);
  }
});

test("font sizes follow the host's base size and font scale", () => {
  assert.match(themeStyles, /--ui-font-size: calc\(var\(--xsec-font-size-base, 14px\) \* var\(--xsec-font-scale, 1\)\);/);
});

test("no source file uses oklch()", () => {
  for (const { name, text } of sources) {
    assert.equal(text.includes("oklch("), false, `${name} uses oklch()`);
  }
});
