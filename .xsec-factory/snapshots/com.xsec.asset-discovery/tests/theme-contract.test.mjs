import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { loadFrontendModule } from "./frontend-module.mjs";

const root = new URL("../", import.meta.url);

// 与 Desktop 的 go/internal/app/webplugins.go themeVars 保持一致；Desktop 增删主题名时同步这里。
const DESKTOP_THEME_NAMES = new Set([
  "window-background", "content-surface", "bg-subtle", "bg-hover", "text-primary", "text-secondary",
  "text-accent", "accent", "border-default", "border-subtle", "status-error", "status-success", "status-warning",
  "radius-md", "radius-lg", "radius-control", "radius-panel", "radius-popover",
  "space-1", "space-2", "space-3", "space-4", "space-5", "space-6",
  "on-primary", "on-accent", "focus", "control-height",
  "motion-state", "motion-popover", "motion-panel",
  "font-size-base", "font-scale", "color-mode", "density", "reduced-motion",
]);

async function frontendSources() {
  const dir = new URL("frontend-src/", root);
  const names = (await readdir(dir)).filter(name => /\.(ts|tsx)$/.test(name)).sort();
  return Promise.all(names.map(async name => ({ name, text: await readFile(new URL(name, dir), "utf8") })));
}

test("every --xsec-* variable the page writes is one the Desktop host pushes", async () => {
  const unknown = [];
  for (const file of await frontendSources()) {
    for (const match of file.text.matchAll(/--xsec-([a-z0-9-]+)/g)) {
      if (!DESKTOP_THEME_NAMES.has(match[1])) unknown.push(`${file.name}: --xsec-${match[1]}`);
    }
  }
  assert.deepEqual(unknown, []);
});

test("the host theme names read by theme.tsx are Desktop theme names", async () => {
  const theme = (await frontendSources()).find(file => file.name === "theme.tsx");
  assert.ok(theme, "theme.tsx 不存在");
  const declared = /const THEME_NAMES = \[([^\]]*)\]/.exec(theme.text);
  assert.ok(declared, "theme.tsx 应声明 THEME_NAMES");
  const names = [...declared[1].matchAll(/"([^"]+)"/g)].map(match => match[1]);
  assert.ok(names.length > 0, "THEME_NAMES 为空");
  for (const name of names) assert.ok(DESKTOP_THEME_NAMES.has(name), `THEME_NAMES 含未知主题名：${name}`);
});

test("every var(--xsec-*) reference carries a fallback so the page renders outside Desktop", async () => {
  const bare = [];
  for (const file of await frontendSources()) {
    for (const match of file.text.matchAll(/var\(--xsec-[a-z0-9-]+\s*\)/g)) bare.push(`${file.name}: ${match[0]}`);
  }
  assert.deepEqual(bare, []);
});

// 直接测 theme.tsx 的纯函数，不需要浏览器。
const { resolveColorMode, resolveTheme } = await loadFrontendModule("theme.tsx");

test("color mode follows the declared mode, then the surface and text colours", () => {
  assert.equal(resolveColorMode({ "color-mode": "dark" }, false), "dark");
  assert.equal(resolveColorMode({ "color-mode": "light", "content-surface": "#111113" }, true), "light");
  assert.equal(resolveColorMode({ "content-surface": "#111113", "text-primary": "#f4f4f5" }, false), "dark");
  assert.equal(resolveColorMode({ "content-surface": "#ffffff", "text-primary": "#18181b" }, true), "light");
  assert.equal(resolveColorMode({ "window-background": "rgb(17, 17, 19)" }, false), "dark");
  assert.equal(resolveColorMode({ "text-primary": "#f4f4f5" }, false), "dark");
  assert.equal(resolveColorMode({}, true), "dark");
  assert.equal(resolveColorMode({}, false), "light");
});

test("theme settings clamp the font scale and read density and motion", () => {
  assert.deepEqual(
    resolveTheme({ "font-scale": "1.2", density: "compact", "reduced-motion": "false" }, false, true),
    { colorMode: "light", density: "compact", fontScale: 1.2, reducedMotion: false },
  );
  assert.equal(resolveTheme({ "font-scale": "3" }, false, false).fontScale, 1.5);
  assert.equal(resolveTheme({ "font-scale": "0.5" }, false, false).fontScale, 0.85);
  assert.equal(resolveTheme({ "font-scale": "abc" }, false, false).fontScale, 1);
  assert.equal(resolveTheme({}, false, false).fontScale, 1);
  assert.equal(resolveTheme({ density: "dense" }, false, false).density, "comfortable");
  assert.equal(resolveTheme({}, false, true).reducedMotion, true);
  assert.equal(resolveTheme({ "reduced-motion": "true" }, false, false).reducedMotion, true);
});

// styles.ts 里的 color-mix() 只能写在 @supports 内：不支持它的 WebView 要看见实心回退，而不是缺色。
const { styles } = await loadFrontendModule("styles.ts");

// 去掉所有 @supports 块（含条件与花括号），剩下的就是不受条件保护的 CSS。
function stripSupportsBlocks(css) {
  let out = "";
  let index = 0;
  for (;;) {
    const start = css.indexOf("@supports", index);
    if (start === -1) return out + css.slice(index);
    out += css.slice(index, start);
    let depth = 0;
    let end = css.indexOf("{", start);
    for (; end < css.length; end++) {
      if (css[end] === "{") depth++;
      else if (css[end] === "}" && --depth === 0) break;
    }
    assert.ok(end < css.length, "@supports 块没有闭合");
    index = end + 1;
  }
}

test("color-mix() appears only inside @supports, so WebViews without it keep the solid fallbacks", () => {
  assert.match(styles, /@supports \(color: color-mix\(in srgb, red 50%, blue\)\)/);
  assert.doesNotMatch(stripSupportsBlocks(styles), /color-mix\(/);
});
