// 项目文件前端的浏览器检查。挂载真实的 frontend/index.js，宿主用假的文件与会话数据代替。
// run.mjs 读取 window.filesFrontendTests.ready 得到用例列表，逐个设置配色与视口宽度后调用 run(name)。
// 每个用例结束时界面停在要截图的状态：文件树，或打开了行评论的预览。
let plugin = null;
// 经典滚动条（约 15px）：插件的 scrollbar-width: thin 在不支持它的引擎里不生效（如 WebKitGTK），这里模拟那种情形。
const classicScrollbars = document.createElement("style");
classicScrollbars.textContent = "html { scrollbar-width: auto !important; }";
document.head.append(classicScrollbars);
const ready = import("/frontend/index.js").then((module) => {
  plugin = module;
});

const LONG_NAME = `项目资料-${"segment-".repeat(24)}设计说明-final.md`;
const SAMPLE_LINES = [
  "// 计算订单金额",
  "export function total(items) {",
  "  let sum = 0;",
  "  for (const item of items) {",
  "    sum += item.price * item.quantity;",
  "  }",
  "  return sum;",
  "}",
  "",
  'export const DEFAULT_CURRENCY = "CNY";',
  // 200 行，让预览撑出页面纵向滚动条；窄屏的行评论编辑框宽度要在有滚动条时也不超出视口。
  ...Array.from({ length: 190 }, (_, index) => `const value${index + 11} = ${index + 11};`),
];
const COMMENT_LINE = 5;
const COMMENT_TEXT = "这里需要处理空值";
const FILES = {
  "": [
    { name: "src", path: "src", is_dir: true, size: 0 },
    { name: LONG_NAME, path: LONG_NAME, is_dir: false, size: 48128 },
    { name: "README.md", path: "README.md", is_dir: false, size: 812 },
  ],
  src: [{ name: "app.js", path: "src/app.js", is_dir: false, size: 1536 }],
};
const CONTEXT = { surface: { bindingRevision: "rev-1" }, workspace: { canAddComposerReference: true } };

// Desktop 推送的 --xsec-* 主题变量（go/internal/app/webplugins.go 的 themeVars）。亮、暗两套取自 Desktop 的默认配色，
// 强调色是测试值。
const HOST_TOKENS = {
  light: {
    "color-mode": "light", "window-background": "#f7f7f8", "content-surface": "#ffffff", "bg-subtle": "#f0f0f2",
    "bg-hover": "#eaeaed", "text-primary": "#18181b", "text-secondary": "#62626b", "text-accent": "#18181b",
    accent: "#0169cc", "border-default": "#dcdce1", "border-subtle": "#e4e4e8", "on-accent": "#ffffff", focus: "#52525b",
    "status-error": "#b42318", "status-success": "#187344", "status-warning": "#8a5700", "radius-md": "8px",
    "radius-lg": "12px", "font-size-base": "14px", "font-scale": "1.000",
  },
  dark: {
    "color-mode": "dark", "window-background": "#111113", "content-surface": "#19191c", "bg-subtle": "#232327",
    "bg-hover": "#2d2d33", "text-primary": "#f4f4f5", "text-secondary": "#a1a1aa", "text-accent": "#f4f4f5",
    accent: "#4aa3ff", "border-default": "#35353c", "border-subtle": "#2a2a30", "on-accent": "#18181b", focus: "#d4d4d8",
    "status-error": "#ff938a", "status-success": "#7ad6a0", "status-warning": "#e9bd70", "radius-md": "8px",
    "radius-lg": "12px", "font-size-base": "14px", "font-scale": "1.000",
  },
};

// 期望的颜色，写成 getComputedStyle 返回的 rgb() 形式。
const EXPECTED = {
  light: { surface: "rgb(255, 255, 255)", text: "rgb(24, 24, 27)", primaryFill: "rgb(24, 24, 27)", primaryText: "rgb(255, 255, 255)" },
  dark: { surface: "rgb(25, 25, 28)", text: "rgb(244, 244, 245)", primaryFill: "rgb(244, 244, 245)", primaryText: "rgb(24, 24, 27)" },
};

// 配色 × 宽度（1440 / 880 / 560 / 320）各测文件树和预览；再加字号缩放、未推送主题和提交行评论。
const cases = [];
for (const scheme of ["light", "dark"]) {
  for (const width of [1440, 880, 560, 320]) {
    cases.push({ name: `${scheme} ${width}px 文件树`, kind: "tree", scheme, width, shot: "tree" });
    cases.push({ name: `${scheme} ${width}px 预览与行评论`, kind: "preview", scheme, width, shot: "preview" });
  }
}
cases.push({ name: "light 320px 字号放大 1.25 倍", kind: "font", scheme: "light", width: 320, shot: null });
cases.push({ name: "dark 560px 宿主未推送主题", kind: "fallback", scheme: "dark", width: 560, shot: null });
cases.push({ name: "light 1440px 提交行评论", kind: "submit", scheme: "light", width: 1440, shot: null });

let mounted = null;

function tokensFor(testCase) {
  if (testCase.kind === "fallback") return {};
  return { ...HOST_TOKENS[testCase.scheme], ...(testCase.kind === "font" ? { "font-scale": "1.250" } : {}) };
}

// 假宿主：记录每一次调用，文件列表与文件内容按固定夹具返回。
function createHost(log) {
  return {
    apiVersion: "1.4",
    request(method, params = {}) {
      log.push({ method, params });
      if (method === "xsec.files.list") return Promise.resolve({ files: FILES[params.directory ?? ""] ?? [] });
      if (method === "xsec.files.read") return Promise.resolve({ content: SAMPLE_LINES.join("\n") });
      if (method === "xsec.workspace.composer.path.add" || method === "xsec.workspace.composer.line-comment.add") {
        return Promise.resolve({});
      }
      return Promise.reject(new Error(`未预期的宿主方法：${method}`));
    },
  };
}

async function mount(testCase) {
  mounted?.instance.dispose();
  const style = document.documentElement.style;
  style.cssText = "";
  for (const [name, value] of Object.entries(tokensFor(testCase))) style.setProperty(`--xsec-${name}`, value);
  const log = [];
  const root = document.createElement("div");
  root.setAttribute("data-xsec-plugin-root", "");
  document.body.replaceChildren(root);
  const instance = plugin.activate(createHost(log));
  mounted = { instance, root, log };
  await instance.mount(root, CONTEXT);
  return mounted;
}

function waitFor(description, probe, timeout = 5000) {
  const deadline = performance.now() + timeout;
  return new Promise((resolve, reject) => {
    const tick = () => {
      const value = probe();
      if (value) resolve(value);
      else if (performance.now() > deadline) reject(new Error(`等待超时：${description}`));
      else setTimeout(tick, 20);
    };
    tick();
  });
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

function expectEqual(actual, expected, label) {
  expect(actual === expected, `${label}：期望 ${expected}，实际 ${actual}`);
}

function expectFound(element, what) {
  expect(element, `页面上没有：${what}`);
  return element;
}

function findByLabel(root, selector, label) {
  return [...root.querySelectorAll(selector)].find((element) => element.getAttribute("aria-label") === label) ?? null;
}

function requireByLabel(root, selector, label) {
  return expectFound(findByLabel(root, selector, label), label);
}

function requireElement(root, selector) {
  return expectFound(root.querySelector(selector), selector);
}

function viewportWidth() {
  return document.documentElement.clientWidth;
}

function expectInsideViewport(element, label) {
  const rect = element.getBoundingClientRect();
  expect(
    rect.left >= -0.5 && rect.right <= viewportWidth() + 0.5,
    `${label}超出视口：左 ${rect.left.toFixed(1)}，右 ${rect.right.toFixed(1)}，视口宽 ${viewportWidth()}`,
  );
}

function expectNoPageOverflow() {
  const { scrollWidth, clientWidth } = document.documentElement;
  expect(scrollWidth <= clientWidth, `页面横向溢出：scrollWidth ${scrollWidth}，clientWidth ${clientWidth}`);
}

function expectRootColors(scheme) {
  const style = getComputedStyle(document.documentElement);
  expectEqual(style.backgroundColor, EXPECTED[scheme].surface, "页面底色");
  expectEqual(style.color, EXPECTED[scheme].text, "正文颜色");
}

// 文件树的版面：长文件名要被省略，大小和添加按钮仍在同一行里，行高不变，标题不被挤压。
function checkTreeLayout(root) {
  expectNoPageOverflow();
  const title = requireElement(root, ".project-files-toolbar strong");
  expectEqual(title.textContent, "项目文件", "工具栏标题");
  expect(
    title.scrollWidth <= title.clientWidth && title.scrollHeight <= title.clientHeight,
    "工具栏标题被挤压或换行",
  );
  const row = requireByLabel(root, ".file-tree-main-action", `打开 ${LONG_NAME}`).closest(".file-tree-row");
  const rowRect = row.getBoundingClientRect();
  const name = requireElement(row, ".file-tree-name");
  const metadata = requireElement(row, ".file-tree-metadata");
  const add = requireElement(row, ".file-tree-add-action");
  expect(rowRect.height <= 33, `长文件名的行高 ${rowRect.height.toFixed(1)}px 超过 32px`);
  expect(name.scrollWidth > name.clientWidth, "长文件名没有被省略");
  expectEqual(metadata.textContent, "47 KB", "文件大小");
  const nameRect = name.getBoundingClientRect();
  const metadataRect = metadata.getBoundingClientRect();
  const addRect = add.getBoundingClientRect();
  expect(nameRect.right <= metadataRect.left + 0.5, "长文件名挤到了文件大小上");
  expect(metadataRect.right <= addRect.left + 0.5, "文件大小挤到了添加按钮上");
  expect(
    addRect.width >= 24 && addRect.right <= rowRect.right + 0.5,
    `添加按钮被挤出文件行（宽 ${addRect.width.toFixed(1)}px）`,
  );
  return row;
}

function waitForPreview(root) {
  return waitFor("预览加载", () => root.querySelectorAll(".file-line-comment-trigger").length === SAMPLE_LINES.length);
}

async function openTree(testCase) {
  const current = await mount(testCase);
  await waitFor("文件树加载", () => current.root.querySelector('[role="tree"]'));
  return current;
}

async function runTree(testCase) {
  const { root } = await openTree(testCase);
  requireByLabel(root, ".file-tree-main-action", "展开 src").click();
  await waitFor("展开 src 后的文件", () => findByLabel(root, ".file-tree-main-action", "打开 app.js"));
  const row = checkTreeLayout(root);
  expectRootColors(testCase.scheme);
  const rect = row.getBoundingClientRect();
  return { hover: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } };
}

async function runFont(testCase) {
  const { root } = await openTree(testCase);
  expectEqual(getComputedStyle(document.documentElement).fontSize, "17.5px", "根字号（字体缩放 1.25）");
  checkTreeLayout(root);
}

async function runFallback(testCase) {
  const { root } = await openTree(testCase);
  expectEqual(getComputedStyle(document.documentElement).fontSize, "14px", "未推送字号时的根字号");
  checkTreeLayout(root);
  expectRootColors(testCase.scheme);
}

// 预览：长文件名的标题与两个按钮同行且不重叠，行评论编辑框留在视口内，提交按钮按配色显示。
// 用例结束时编辑框保持打开，供截图。
async function runPreview(testCase) {
  const { root } = await openTree(testCase);
  requireByLabel(root, ".file-tree-main-action", `打开 ${LONG_NAME}`).click();
  await waitForPreview(root);
  expectNoPageOverflow();
  expect(window.innerWidth > document.documentElement.clientWidth, "预览没有纵向滚动条，窄屏的滚动条情形没有被覆盖");
  const title = requireElement(root, ".project-file-title strong");
  const back = requireByLabel(root, "button", "返回项目文件树");
  const composer = requireByLabel(root, "button", `添加 ${LONG_NAME} 到会话`);
  expectInsideViewport(back, "返回按钮");
  expectInsideViewport(composer, "添加到会话按钮");
  expect(title.scrollWidth > title.clientWidth, "预览里的长文件名没有被省略");
  expect(title.getBoundingClientRect().width >= 40, "预览标题被挤压");
  expect(
    title.getBoundingClientRect().right <= composer.getBoundingClientRect().left + 0.5,
    "预览标题与添加按钮重叠",
  );
  requireByLabel(root, "button", `评论第 ${COMMENT_LINE} 行`).click();
  const editor = await waitFor("行评论编辑框", () => root.querySelector(".file-line-comment-editor"));
  expectInsideViewport(editor, "行评论编辑框");
  const textarea = requireElement(root, "[data-comment-input]");
  textarea.value = COMMENT_TEXT;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  const submit = requireElement(root, ".project-files-primary");
  expect(!submit.disabled, "填写评论后提交按钮仍是禁用状态");
  const style = getComputedStyle(submit);
  expectEqual(style.backgroundColor, EXPECTED[testCase.scheme].primaryFill, "提交按钮底色");
  expectEqual(style.color, EXPECTED[testCase.scheme].primaryText, "提交按钮文字颜色");
  expectRootColors(testCase.scheme);
}

// 提交：评论内容、行号、文件路径和该行原文都要进入会话请求，提交后编辑框关闭。
async function runSubmit(testCase) {
  const { root, log } = await openTree(testCase);
  requireByLabel(root, ".file-tree-main-action", "展开 src").click();
  await waitFor("展开 src 后的文件", () => findByLabel(root, ".file-tree-main-action", "打开 app.js"));
  requireByLabel(root, ".file-tree-main-action", "打开 app.js").click();
  await waitForPreview(root);
  requireByLabel(root, "button", `评论第 ${COMMENT_LINE} 行`).click();
  await waitFor("行评论编辑框", () => root.querySelector("[data-comment-input]"));
  const textarea = requireElement(root, "[data-comment-input]");
  textarea.value = COMMENT_TEXT;
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
  requireElement(root, ".project-files-primary").click();
  await waitFor("提交后关闭行评论", () => !root.querySelector(".file-line-comment-editor"));
  const request = log.find((item) => item.method === "xsec.workspace.composer.line-comment.add");
  expect(request, "提交后没有发送行评论请求");
  expectEqual(request.params.comment, COMMENT_TEXT, "评论内容");
  expectEqual(request.params.line, COMMENT_LINE, "评论行号");
  expectEqual(request.params.path, "src/app.js", "评论文件路径");
  expectEqual(request.params.expectedLine, SAMPLE_LINES[COMMENT_LINE - 1], "期望的行内容");
}

const RUNNERS = { tree: runTree, preview: runPreview, font: runFont, fallback: runFallback, submit: runSubmit };

async function run(name) {
  try {
    await ready;
    const testCase = cases.find((item) => item.name === name);
    expect(testCase, `没有这个用例：${name}`);
    await new Promise((resolve) => setTimeout(resolve, 30));
    const outcome = (await RUNNERS[testCase.kind](testCase)) ?? {};
    return { name, ok: true, hover: outcome.hover ?? null };
  } catch (error) {
    return { name, ok: false, hover: null, error: error instanceof Error ? error.message : String(error) };
  }
}

window.filesFrontendTests = {
  ready: ready.then(() => cases.map(({ name, width, scheme, shot }) => ({ name, width, scheme, shot }))),
  run,
};
