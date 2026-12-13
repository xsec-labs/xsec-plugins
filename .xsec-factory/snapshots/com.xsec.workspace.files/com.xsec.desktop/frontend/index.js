// frontend-src/model.js
var MAX_COMMENT_CHARACTERS = 32768;
var MAX_PREVIEW_LINES = 2e3;
var PREVIEW_OVERFLOW_ALLOWANCE = 1;
var KILOBYTE = 1024;
var MEGABYTE = KILOBYTE * KILOBYTE;
function text(value, label) {
  if (typeof value !== "string" || !value) throw new Error(`${label}格式无效`);
  return value;
}
function fileEntry(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("项目文件条目格式无效");
  const entry = value;
  if (typeof entry.is_dir !== "boolean" || typeof entry.size !== "number" || !Number.isFinite(entry.size)) {
    throw new Error("项目文件元数据格式无效");
  }
  return { name: text(entry.name, "文件名"), path: text(entry.path, "文件路径"), isDirectory: entry.is_dir, size: entry.size };
}
function fileEntries(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || !Array.isArray(value.files)) {
    throw new Error("项目文件列表结果无效");
  }
  return value.files.map(fileEntry);
}
function fileContent(value) {
  if (!value || typeof value !== "object" || Array.isArray(value) || typeof value.content !== "string") {
    throw new Error("文件读取结果无有效文本内容");
  }
  return value.content;
}
function previewLines(content) {
  const lines = content.split(/\r?\n/, MAX_PREVIEW_LINES + PREVIEW_OVERFLOW_ALLOWANCE);
  return { lines: lines.slice(0, MAX_PREVIEW_LINES), truncated: lines.length > MAX_PREVIEW_LINES };
}
function formatFileSize(size) {
  if (size < KILOBYTE) return `${size} B`;
  if (size < MEGABYTE) return `${(size / KILOBYTE).toFixed(size < KILOBYTE * 10 ? 1 : 0)} KB`;
  return `${(size / MEGABYTE).toFixed(1)} MB`;
}
function workspaceKey(context) {
  const revision = context?.surface?.bindingRevision;
  return typeof revision === "string" ? revision : "";
}
function composerWritable(context) {
  return context?.workspace?.canAddComposerReference === true;
}
function commentText(value) {
  const comment = text(value, "评论").trim();
  if (!comment || comment.length > MAX_COMMENT_CHARACTERS) throw new Error("评论内容无效");
  return comment;
}

// frontend-src/highlight.js
var MAX_HIGHLIGHT_LENGTH = 2e3;
var KEYWORDS = "abstract as async await break case catch chan class const continue def default defer del do elif else enum export extends false final finally fn for from func function go if impl implements import in interface is let match mod mut new nil none null package private protected pub public raise return select self static struct super switch this throw true try type typeof undefined use var void while with yield";
var SLASH = "c cc cpp cs css go h hpp java js jsx kt mjs cjs php rs scala scss swift ts tsx";
var HASH = "bash cfg conf dockerfile env ini makefile mk pl py rb sh tf toml yaml yml zsh";
var DASH = "lua sql";
var STRING = "\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*'|`[^`]*`";
var NUMBER = "\\b(?:0[xX][\\da-fA-F]+|\\d+(?:\\.\\d+)?)\\b";
var WORD = `\\b(?:${KEYWORDS.split(" ").join("|")})\\b`;
function grammar(comment) {
  return new RegExp(`(${comment})|(${STRING})|(${NUMBER})|(${WORD})`, "g");
}
var grammars = /* @__PURE__ */ new Map();
for (const name of SLASH.split(" ")) grammars.set(name, grammar("//.*$|/\\*.*?\\*/"));
for (const name of HASH.split(" ")) grammars.set(name, grammar("#.*$"));
for (const name of DASH.split(" ")) grammars.set(name, grammar("--.*$"));
grammars.set("json", grammar("(?!)"));
var CLASSES = ["tok-comment", "tok-string", "tok-number", "tok-keyword"];
function grammarFor(fileName) {
  const name = fileName.toLowerCase();
  const extension = name.includes(".") ? name.slice(name.lastIndexOf(".") + 1) : name;
  return grammars.get(extension) ?? null;
}
function tokens(line, pattern) {
  if (!pattern || line.length > MAX_HIGHLIGHT_LENGTH) return [[line, ""]];
  const parts = [];
  let last = 0;
  pattern.lastIndex = 0;
  for (let match = pattern.exec(line); match; match = pattern.exec(line)) {
    if (!match[0]) {
      pattern.lastIndex += 1;
      continue;
    }
    if (match.index > last) parts.push([line.slice(last, match.index), ""]);
    parts.push([match[0], CLASSES[match.slice(1).findIndex((group) => group !== void 0)]]);
    last = match.index + match[0].length;
  }
  if (last < line.length) parts.push([line.slice(last), ""]);
  return parts;
}
function highlightInto(target, line, pattern) {
  for (const [text2, className] of tokens(line, pattern)) {
    if (!className) target.append(text2);
    else {
      const span = document.createElement("span");
      span.className = className;
      span.textContent = text2;
      target.append(span);
    }
  }
}

// frontend-src/icons.js
var SVG_NAMESPACE = "http://www.w3.org/2000/svg";
var iconPaths = {
  alert: ["circle:12:12:9", "path:M12 8v5", "path:M12 16.5v.01"],
  arrowLeft: ["path:M19 12H5", "path:M11 6l-6 6 6 6"],
  at: ["circle:12:12:4", "path:M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"],
  check: ["circle:12:12:9", "path:M8.5 12.5l2.5 2.5 4.5-5"],
  chevronRight: ["path:M9 6l6 6-6 6"],
  file: ["path:M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z", "path:M14 3v5h5"],
  folder: ["path:M3 7a2 2 0 0 1 2-2h4.5l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"],
  folderOpen: ["path:M3 17V7a2 2 0 0 1 2-2h4.5l2 2H18a2 2 0 0 1 2 2v1", "path:M3 17l2.2-5.6A2 2 0 0 1 7 10h13.5a1 1 0 0 1 .9 1.4L19 17.7a2 2 0 0 1-1.9 1.3H5a2 2 0 0 1-2-2Z"],
  message: ["path:M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.7-.9L3 21l1.8-4.6a8.4 8.4 0 0 1-.9-3.9 8.4 8.4 0 0 1 8.4-8.4 8.5 8.5 0 0 1 8.7 7.5Z"],
  plus: ["path:M12 5v14", "path:M5 12h14"],
  refresh: ["path:M20 11a8 8 0 0 0-14.3-4.3L4 8.5", "path:M4 4v4.5h4.5", "path:M4 13a8 8 0 0 0 14.3 4.3l1.7-1.8", "path:M20 20v-4.5h-4.5"]
};
function svgElement(name) {
  return document.createElementNS(SVG_NAMESPACE, name);
}
function appendShape(svg, descriptor) {
  const [kind, ...values] = descriptor.split(":");
  const node = svgElement(kind);
  if (kind === "circle") ["cx", "cy", "r"].forEach((name, index) => node.setAttribute(name, values[index]));
  if (kind === "path") node.setAttribute("d", values.join(":"));
  svg.append(node);
}
function icon(name, size = 16) {
  const svg = svgElement("svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("fill", "none");
  svg.setAttribute("height", String(size));
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("stroke-width", size <= 12 ? "2.5" : "1.75");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  for (const descriptor of iconPaths[name] ?? []) appendShape(svg, descriptor);
  return svg;
}

// frontend-src/view-utils.js
function element(name, className, content) {
  const node = document.createElement(name);
  if (className) node.className = className;
  if (content !== void 0) node.textContent = content;
  return node;
}
function actionButton(className, label, onClick) {
  const button = element("button", className);
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}
function errorNotice(message, retry) {
  const notice = element("div", "ui-notice");
  notice.setAttribute("role", "alert");
  notice.append(icon("alert", 14), element("span", "", message));
  if (retry) {
    const button = actionButton("ui-button", "重试", retry);
    button.textContent = "重试";
    notice.append(button);
  }
  return notice;
}
function errorPanel(message, retry) {
  const panel = element("section", "ui-empty is-error");
  panel.setAttribute("role", "alert");
  const mark = element("span", "ui-empty-mark");
  mark.append(icon("alert", 20));
  panel.append(mark, element("p", "", message));
  if (retry) {
    const button = actionButton("ui-button", "重试", retry);
    button.textContent = "重试";
    panel.append(button);
  }
  return panel;
}
function emptyPanel(message, iconName = "folderOpen") {
  const panel = element("section", "ui-empty");
  const mark = element("span", "ui-empty-mark");
  mark.append(icon(iconName, 20));
  panel.append(mark, element("strong", "", message));
  return panel;
}
function noticePanel(message) {
  const notice = element("div", "ui-toast");
  notice.setAttribute("aria-live", "polite");
  notice.setAttribute("role", "status");
  notice.append(icon("check", 16), element("span", "", message));
  return notice;
}
function loadingPanel(rows = 8) {
  const panel = element("section", "ui-skeleton");
  panel.setAttribute("aria-busy", "true");
  panel.setAttribute("aria-label", "加载中");
  for (let index = 0; index < rows; index += 1) panel.append(element("span", ""));
  return panel;
}
function focusLater(selector) {
  queueMicrotask(() => document.querySelector(selector)?.focus());
}

// frontend-src/preview-view.js
function composerButton(controller, file) {
  const button = actionButton("ui-button is-ghost is-icon project-file-header-action", `添加 ${file.name} 到会话`, () => {
    void controller.addPath(file);
  });
  const busy = controller.state.addingPaths.has(file.path);
  button.disabled = !controller.composerWritable || busy;
  button.title = controller.composerWritable ? "添加到会话" : "当前会话不可编辑";
  if (busy) button.setAttribute("aria-busy", "true");
  button.append(icon(busy ? "refresh" : "at"));
  return button;
}
function commentEditor(controller, lineNumber, code) {
  const editor = element("form", "file-line-comment-editor");
  const heading = element("div", "file-line-comment-heading");
  heading.append(icon("message"), element("strong", "", "本地评论"), element("small", "", `对第 ${lineNumber} 行发表评论`));
  const input = document.createElement("textarea");
  input.dataset.commentInput = "";
  input.setAttribute("aria-label", "评论");
  input.placeholder = "输入给 Agent 的评论…";
  input.value = controller.state.comment;
  let submit;
  input.addEventListener("input", () => {
    controller.state.comment = input.value;
    if (submit) submit.disabled = !controller.composerWritable || !input.value.trim();
  });
  input.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      event.preventDefault();
      void controller.submitComment(lineNumber, code);
    }
  });
  const footer = element("footer", "file-line-comment-footer");
  const cancel = actionButton("ui-button", "取消评论", () => controller.cancelComment());
  cancel.textContent = "取消";
  submit = actionButton("ui-button is-primary project-files-primary", "添加到对话框", () => {
    void controller.submitComment(lineNumber, code);
  });
  submit.disabled = !controller.composerWritable || controller.state.submittingComment || !input.value.trim();
  if (controller.state.submittingComment) submit.setAttribute("aria-busy", "true");
  submit.textContent = "添加到对话框";
  editor.addEventListener("submit", (event) => {
    event.preventDefault();
    void controller.submitComment(lineNumber, code);
  });
  const hint = element("kbd", "", /mac/i.test(navigator.platform) ? "⌘ Enter 提交" : "Ctrl Enter 提交");
  hint.setAttribute("aria-hidden", "true");
  footer.append(hint, cancel, submit);
  editor.append(heading, input, footer);
  focusLater("[data-comment-input]");
  return editor;
}
function codeRows(controller) {
  const table = element("div", "project-file-code");
  table.setAttribute("aria-label", `${controller.state.selected.name} 文件内容`);
  table.setAttribute("role", "table");
  const preview = previewLines(controller.state.content);
  const pattern = grammarFor(controller.state.selected.name);
  table.style.setProperty("--line-digits", String(String(preview.lines.length).length));
  preview.lines.forEach((code, index) => {
    const lineNumber = index + 1;
    const line = element("div", `project-file-line${controller.state.commentLine === lineNumber ? " is-commenting" : ""}`);
    line.setAttribute("role", "row");
    const trigger = actionButton("file-line-comment-trigger", `评论第 ${lineNumber} 行`, () => controller.startComment(lineNumber));
    trigger.disabled = !controller.composerWritable;
    trigger.append(icon("plus", 12));
    const text2 = element("code", "");
    if (code) highlightInto(text2, code, pattern);
    else text2.textContent = " ";
    line.append(trigger, element("span", "file-line-number", String(lineNumber)), text2);
    if (controller.state.commentLine === lineNumber) line.append(commentEditor(controller, lineNumber, code));
    table.append(line);
  });
  return { table, truncated: preview.truncated };
}
function renderPreview(controller) {
  const file = controller.state.selected;
  const view = element("section", "project-files-view has-preview");
  const preview = element("section", "project-file-preview");
  const header = element("header", "");
  const back = actionButton("ui-button is-ghost is-icon project-file-header-action", "返回项目文件树", () => controller.closeFile());
  back.title = "返回";
  back.append(icon("arrowLeft"));
  const title = element("div", "project-file-title");
  const path = element("small", "");
  path.title = file.path;
  path.append(element("bdi", "", file.path));
  title.append(element("strong", "", file.name), path);
  header.append(back, title, composerButton(controller, file));
  preview.append(header);
  if (controller.state.actionError) preview.append(errorNotice(controller.state.actionError));
  if (controller.state.actionNotice) preview.append(noticePanel(controller.state.actionNotice));
  if (controller.state.previewError) preview.append(errorPanel(controller.state.previewError, () => {
    void controller.openFile(file);
  }));
  else if (controller.state.fileLoading) preview.append(loadingPanel());
  else {
    const code = codeRows(controller);
    preview.append(code.table);
    if (code.truncated) preview.append(element("p", "project-file-truncated", `文件行数较多，仅显示前 ${MAX_PREVIEW_LINES.toLocaleString()} 行`));
  }
  view.append(preview);
  return view;
}

// frontend-src/theme.js
var themeStyles = `
:root {
  --d-canvas: #f7f7f8; --d-surface: #ffffff; --d-subtle: #f0f0f2; --d-hover: #eaeaed;
  --d-text: #18181b; --d-muted: #62626b; --d-border: #dcdce1; --d-accent: #0169cc;
  --d-danger: #b42318; --d-success: #187344; --d-warning: #8a5700;
}
@media (prefers-color-scheme: dark) {
  :root {
    --d-canvas: #111113; --d-surface: #19191c; --d-subtle: #232327; --d-hover: #2d2d33;
    --d-text: #f4f4f5; --d-muted: #a1a1aa; --d-border: #35353c; --d-accent: #0169cc;
    --d-danger: #ff938a; --d-success: #7ad6a0; --d-warning: #e9bd70;
  }
}
:root {
  --ui-canvas: var(--xsec-window-background, var(--d-canvas));
  --ui-surface: var(--xsec-content-surface, var(--d-surface));
  --ui-subtle: var(--xsec-bg-subtle, var(--d-subtle));
  --ui-hover: var(--xsec-bg-hover, var(--d-hover));
  --ui-text: var(--xsec-text-primary, var(--d-text));
  --ui-muted: var(--xsec-text-secondary, var(--d-muted));
  --ui-border: var(--xsec-border-default, var(--d-border));
  --ui-hairline: var(--xsec-border-subtle, var(--d-border));
  /* 文字和图标用强调色；它与焦点环同值。 */
  --ui-accent: var(--xsec-accent, var(--d-accent));
  /* 实心底（主操作、行内评论按钮）用 text-accent，底上的文字用 on-accent。 */
  --ui-accent-fill: var(--xsec-text-accent, var(--d-accent));
  --ui-on-accent: var(--xsec-on-accent, #ffffff);
  --ui-focus: var(--xsec-focus, var(--ui-accent));
  --ui-danger: var(--xsec-status-error, var(--d-danger));
  --ui-success: var(--xsec-status-success, var(--d-success));
  --ui-warning: var(--xsec-status-warning, var(--d-warning));
  --ui-radius: var(--xsec-radius-md, 8px);
  --ui-radius-panel: var(--xsec-radius-lg, 12px);
  /* 字号跟随 Desktop 的字体缩放；其余字号按 14px 基准的比例推出，默认外观不变。 */
  --ui-font-size: calc(var(--xsec-font-size-base, 14px) * var(--xsec-font-scale, 1));
  --ui-font-xs: calc(var(--ui-font-size) * 11 / 14);
  --ui-font-sm: calc(var(--ui-font-size) * 12 / 14);
  --ui-font-code: calc(var(--ui-font-size) * 13 / 14);
  --ui-line-code: calc(var(--ui-font-size) * 20 / 14);
  --ui-shadow: 0 8px 24px rgba(0, 0, 0, .12), 0 1px 2px rgba(0, 0, 0, .08);
  --ui-font: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", system-ui, sans-serif;
  --ui-mono: ui-monospace, "SF Mono", "Cascadia Mono", Consolas, "Liberation Mono", monospace;
  --ui-ease: cubic-bezier(.2, 0, 0, 1);
  /* 派生色的普通值：旧 WebView 用这一组，@supports 通过时由下面的块覆盖。 */
  --ui-accent-soft: var(--ui-hover);
  --ui-accent-hover: var(--ui-accent-fill);
  --ui-danger-soft: var(--ui-subtle);
  --ui-faint: var(--ui-muted);
  --ui-pressed: var(--ui-hover);
  --ui-row-hover: var(--ui-subtle);
  --ui-selection: var(--ui-hover);
  --ui-scrollbar: var(--ui-border);
  background: var(--ui-surface);
  color: var(--ui-text);
  font-family: var(--ui-font);
  font-size: var(--ui-font-size);
  line-height: 1.45;
  -webkit-font-smoothing: antialiased;
}
@supports (color: color-mix(in srgb, red 50%, blue)) {
  :root {
    --ui-accent-soft: color-mix(in srgb, var(--ui-accent) 14%, transparent);
    --ui-accent-hover: color-mix(in srgb, var(--ui-accent-fill) 88%, var(--ui-text));
    --ui-danger-soft: color-mix(in srgb, var(--ui-danger) 12%, transparent);
    --ui-faint: color-mix(in srgb, var(--ui-muted) 72%, var(--ui-surface));
    --ui-pressed: color-mix(in srgb, var(--ui-hover) 80%, var(--ui-text));
    --ui-row-hover: color-mix(in srgb, var(--ui-hover) 60%, transparent);
    --ui-selection: color-mix(in srgb, var(--ui-accent) 28%, transparent);
    --ui-scrollbar: color-mix(in srgb, var(--ui-muted) 40%, transparent);
  }
}
*, *::before, *::after { box-sizing: border-box; }
html, body, [data-xsec-plugin-root] { min-width: 0; min-height: 100%; margin: 0; }
button, textarea, input { font: inherit; color: inherit; }
button { -webkit-tap-highlight-color: transparent; }
:focus-visible { outline: 2px solid var(--ui-focus); outline-offset: 1px; }
::selection { background: var(--ui-selection); }
* { scrollbar-width: thin; scrollbar-color: var(--ui-scrollbar) transparent; }

/* 按钮：默认灰底，主操作用强调色实心，图标按钮透明底。高度 32，与 Desktop 的紧凑密度一致。 */
.ui-button {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px;
  height: 32px; padding: 0 12px; border: 0; border-radius: var(--ui-radius);
  background: var(--ui-subtle); color: var(--ui-text); font-weight: 500; white-space: nowrap; cursor: pointer;
  transition: background-color .12s var(--ui-ease), color .12s var(--ui-ease), opacity .12s var(--ui-ease);
}
.ui-button:hover:not(:disabled) { background: var(--ui-hover); }
.ui-button:active:not(:disabled) { background: var(--ui-pressed); }
.ui-button:disabled { cursor: not-allowed; opacity: .45; }
.ui-button.is-primary { background: var(--ui-accent-fill); color: var(--ui-on-accent); }
.ui-button.is-primary:hover:not(:disabled) { background: var(--ui-accent-hover); }
.ui-button.is-ghost { background: transparent; color: var(--ui-muted); }
.ui-button.is-ghost:hover:not(:disabled) { background: var(--ui-hover); color: var(--ui-text); }
.ui-button.is-icon { width: 32px; padding: 0; }
.ui-button[aria-busy="true"] svg { animation: ui-spin .9s linear infinite; }
.ui-button svg { flex: 0 0 auto; }

/* 提示条只用于错误；成功的确认用底部的状态气泡。 */
.ui-notice {
  display: flex; align-items: flex-start; gap: 8px; margin: 8px 12px 0; padding: 8px 12px;
  border-radius: var(--ui-radius); background: var(--ui-danger-soft); color: var(--ui-danger); overflow-wrap: anywhere;
}
.ui-notice svg { flex: 0 0 auto; margin-top: 2px; }
.ui-notice span { flex: 1; min-width: 0; }
.ui-notice .ui-button { height: 26px; padding: 0 8px; font-size: var(--ui-font-sm); margin: -2px 0; background: transparent; color: inherit; box-shadow: inset 0 0 0 1px currentColor; }
.ui-toast {
  position: fixed; left: 50%; bottom: 16px; z-index: 5; transform: translateX(-50%);
  display: flex; align-items: center; gap: 8px; max-width: calc(100% - 32px); padding: 7px 12px 7px 10px;
  border: 1px solid var(--ui-hairline); border-radius: 999px; background: var(--ui-surface); color: var(--ui-text);
  box-shadow: var(--ui-shadow); animation: ui-rise .2s var(--ui-ease);
}
.ui-toast svg { flex: 0 0 auto; color: var(--ui-success); }
.ui-toast span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* ⓘ：悬停、键盘聚焦或点按时展开说明。 */
.ui-info {
  position: relative; display: grid; flex: 0 0 auto; width: 24px; height: 24px; place-items: center; padding: 0; border: 0;
  border-radius: 50%; background: transparent; color: var(--ui-muted); cursor: help;
}
.ui-info:hover, .ui-info[aria-expanded="true"] { background: var(--ui-hover); color: var(--ui-text); }
.ui-info-tip {
  display: none; position: absolute; top: calc(100% + 6px); left: 0; z-index: 6; width: max-content; max-width: min(240px, 70vw);
  padding: 6px 10px; border: 1px solid var(--ui-hairline); border-radius: var(--ui-radius); background: var(--ui-surface);
  color: var(--ui-text); box-shadow: var(--ui-shadow); font-size: var(--ui-font-sm); font-weight: 400; line-height: 1.5; text-align: left; white-space: normal;
}
.ui-info:hover .ui-info-tip, .ui-info:focus-visible .ui-info-tip, .ui-info[aria-expanded="true"] .ui-info-tip { display: block; }

.ui-empty { display: grid; justify-items: center; align-content: center; gap: 10px; min-height: 220px; padding: 32px 24px; color: var(--ui-muted); text-align: center; }
.ui-empty-mark { display: grid; width: 40px; height: 40px; place-items: center; border-radius: var(--ui-radius-panel); background: var(--ui-subtle); color: var(--ui-muted); }
.ui-empty strong { color: var(--ui-text); font-size: var(--ui-font-size); font-weight: 600; }
.ui-empty.is-error .ui-empty-mark { background: var(--ui-danger-soft); color: var(--ui-danger); }
.ui-empty p { max-width: 320px; margin: 0; overflow-wrap: anywhere; }

.ui-skeleton { display: grid; gap: 10px; padding: 12px 16px; }
.ui-skeleton span {
  display: block; height: 14px; border-radius: 4px;
  background: linear-gradient(90deg, var(--ui-subtle) 25%, var(--ui-hover) 50%, var(--ui-subtle) 75%) 0 0 / 200% 100%;
  animation: ui-shimmer 1.4s linear infinite;
}
.ui-skeleton span:nth-child(3n + 1) { width: 62%; }
.ui-skeleton span:nth-child(3n + 2) { width: 84%; }
.ui-skeleton span:nth-child(3n) { width: 46%; }

@keyframes ui-spin { to { transform: rotate(360deg); } }
@keyframes ui-shimmer { to { background-position: -200% 0; } }
@keyframes ui-rise { from { opacity: 0; transform: translate(-50%, 6px); } }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; }
}
`;

// frontend-src/styles.js
var styles = `${themeStyles}
.project-files-view { display: flex; flex-direction: column; min-height: 100vh; background: var(--ui-surface); }

/* 面板头：标题在左、操作在右，滚动时留在顶部。 */
.project-files-toolbar, .project-file-preview > header {
  position: sticky; top: 0; z-index: 3; display: flex; align-items: center; gap: 8px;
  height: 52px; flex: 0 0 auto; padding: 0 8px 0 12px;
  border-bottom: 1px solid var(--ui-hairline); background: var(--ui-surface);
}
.project-files-toolbar strong { flex: 1; min-width: 0; font-size: var(--ui-font-size); font-weight: 600; }

/* 文件树 */
.file-tree { display: grid; padding: 8px 8px 56px; }
.file-tree-branch { display: contents; }
.file-tree-row {
  position: relative; display: grid; min-width: 0; height: 32px;
  grid-template-columns: minmax(0, 1fr) auto; align-items: center;
  padding-left: calc(var(--file-tree-depth) * 16px); border-radius: var(--ui-radius);
  transition: background-color .12s var(--ui-ease);
}
.file-tree-row:hover, .file-tree-row:focus-within { background: var(--ui-hover); }
.file-tree-row::before {
  content: ""; position: absolute; inset: 0 auto 0 11px; width: calc(var(--file-tree-depth) * 16px);
  background: repeating-linear-gradient(90deg, var(--ui-hairline) 0 1px, transparent 1px 16px);
  pointer-events: none;
}
.file-tree-main-action {
  display: grid; min-width: 0; height: 100%; grid-template-columns: 14px 16px minmax(0, 1fr) auto;
  align-items: center; gap: 6px; padding: 0 8px 0 4px; border: 0; border-radius: var(--ui-radius);
  background: transparent; color: var(--ui-muted); cursor: pointer; text-align: left;
}
.file-tree-main-action:focus-visible { outline-offset: -2px; }
.file-tree-chevron { display: grid; place-items: center; color: var(--ui-faint); transition: transform .12s var(--ui-ease); }
.file-tree-chevron.is-open { transform: rotate(90deg); }
.file-tree-icon { display: grid; place-items: center; }
.file-tree-icon.is-directory { color: var(--ui-accent); }
.file-tree-name { overflow: hidden; color: var(--ui-text); text-overflow: ellipsis; white-space: nowrap; }
.file-tree-metadata { color: var(--ui-muted); font-size: var(--ui-font-sm); font-variant-numeric: tabular-nums; white-space: nowrap; }
.file-tree-add-action { margin-right: 2px; opacity: 0; }
.file-tree-add-action.ui-button { width: 26px; height: 26px; padding: 0; }
.file-tree-row:hover .file-tree-add-action,
.file-tree-add-action:focus-visible,
.file-tree-add-action[aria-busy="true"] { opacity: 1; }
.file-tree-add-action:hover:not(:disabled) { background: var(--ui-accent-soft); color: var(--ui-accent); }
.file-tree-add-action:disabled { opacity: 0; }
.file-tree-row:hover .file-tree-add-action:disabled { opacity: .4; }
.file-tree .ui-skeleton { padding: 6px 8px 6px calc(var(--file-tree-depth) * 16px + 28px); }
.file-tree .ui-notice { margin: 4px 0 4px calc(var(--file-tree-depth) * 16px + 8px); }

/* 预览 */
.project-file-preview { display: flex; flex: 1; flex-direction: column; min-width: 0; }
.project-file-preview > header { padding-left: 8px; }
.project-file-preview > .ui-notice { margin-bottom: 8px; }
.project-file-title { display: grid; flex: 1; grid-template-columns: minmax(0, 1fr); min-width: 0; line-height: 1.25; }
.project-file-title strong { overflow: hidden; font-size: var(--ui-font-size); font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.project-file-title small {
  overflow: hidden; color: var(--ui-muted); direction: rtl; font-family: var(--ui-mono); font-size: var(--ui-font-sm); line-height: 1.3;
  text-align: left; text-overflow: ellipsis; white-space: nowrap;
}
.project-file-title small bdi { direction: ltr; }
.project-file-code {
  flex: 1; overflow: auto hidden; padding: 6px 0 56px; background: var(--ui-surface);
  container-type: inline-size;
  font-family: var(--ui-mono); font-size: var(--ui-font-code); line-height: var(--ui-line-code); tab-size: 4;
}
.project-file-line {
  position: relative; display: grid; min-width: max-content;
  grid-template-columns: 26px calc(var(--line-digits, 3) * 1ch + 18px) minmax(240px, 1fr);
}
.project-file-line:hover { background: var(--ui-row-hover); }
.project-file-line.is-commenting { background: var(--ui-accent-soft); box-shadow: inset 2px 0 0 var(--ui-accent); }
.file-line-comment-trigger {
  display: grid; width: 18px; height: 18px; place-items: center; place-self: center end; padding: 0; border: 0;
  border-radius: 5px; background: var(--ui-accent-fill); color: var(--ui-on-accent); cursor: pointer;
  opacity: 0; pointer-events: none; transition: transform .12s var(--ui-ease);
}
.project-file-line:hover .file-line-comment-trigger:not(:disabled), .file-line-comment-trigger:focus-visible { opacity: 1; pointer-events: auto; }
.file-line-comment-trigger:hover { transform: scale(1.12); }
.file-line-number { padding: 0 12px 0 6px; color: var(--ui-muted); font-variant-numeric: tabular-nums; text-align: right; user-select: none; }
.project-file-line.is-commenting .file-line-number { color: var(--ui-accent); }
.project-file-line code { padding-right: 16px; color: var(--ui-text); font: inherit; white-space: pre; }
.tok-comment { color: var(--ui-muted); font-style: italic; }
.tok-string { color: var(--ui-success); }
.tok-number { color: var(--ui-warning); }
.tok-keyword { color: var(--ui-accent); }

/* 行评论：一张卡片，取消在左、提交在右。 */
.file-line-comment-editor {
  position: sticky; left: 12px; grid-column: 1 / -1; width: min(480px, calc(100vw - 24px));
  margin: 6px 0 10px 12px; padding: 12px; border: 1px solid var(--ui-border); border-radius: var(--ui-radius-panel);
  background: var(--ui-surface); box-shadow: var(--ui-shadow);
  font-family: var(--ui-font); font-size: var(--ui-font-size); line-height: 1.45;
}
/* 有页面滚动条时 100vw 会包含滚动条宽度，窄屏下编辑框会超出可见区域；支持容器单位的引擎改用代码区宽度。 */
@supports (width: 1cqw) {
  .file-line-comment-editor { width: min(480px, calc(100cqw - 24px)); }
}
.file-line-comment-heading { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; color: var(--ui-muted); }
.file-line-comment-heading strong { color: var(--ui-text); font-weight: 600; }
.file-line-comment-heading small { margin-left: auto; padding: 1px 8px; border-radius: 999px; background: var(--ui-subtle); font-size: var(--ui-font-sm); }
.file-line-comment-editor textarea {
  display: block; width: 100%; min-height: 72px; resize: vertical; padding: 8px 10px; border: 1px solid transparent;
  border-radius: var(--ui-radius); background: var(--ui-subtle); color: var(--ui-text); line-height: 1.5;
  transition: border-color .12s var(--ui-ease), background-color .12s var(--ui-ease);
}
.file-line-comment-editor textarea::placeholder { color: var(--ui-muted); }
.file-line-comment-editor textarea:focus { border-color: var(--ui-accent); background: var(--ui-surface); outline: 0; }
.file-line-comment-footer { display: flex; align-items: center; gap: 8px; margin-top: 10px; }
.file-line-comment-footer .ui-button:first-of-type { margin-left: auto; }
.file-line-comment-footer kbd { color: var(--ui-muted); font-family: var(--ui-font); font-size: var(--ui-font-xs); line-height: 1; }
.project-file-truncated { margin: 0; padding: 10px 16px 56px; border-top: 1px solid var(--ui-hairline); color: var(--ui-muted); font-size: var(--ui-font-sm); text-align: center; }

@media (hover: none) {
  .file-tree-add-action:not(:disabled) { opacity: 1; }
  .file-line-comment-trigger:not(:disabled) { opacity: .55; pointer-events: auto; }
}
@media (max-width: 380px) {
  .file-line-comment-footer kbd { display: none; }
}
`;

// frontend-src/tree-view.js
function entryAction(controller, entry) {
  return entry.isDirectory ? () => {
    void controller.toggleDirectory(entry);
  } : () => {
    void controller.openFile(entry);
  };
}
function addButton(controller, entry) {
  const label = `添加 ${entry.name} 到会话`;
  const button = actionButton("ui-button is-ghost is-icon file-tree-add-action", label, () => {
    void controller.addPath(entry);
  });
  const busy = controller.state.addingPaths.has(entry.path);
  button.disabled = !controller.composerWritable || busy;
  button.title = controller.composerWritable ? "添加到会话" : "当前会话不可编辑";
  if (busy) button.setAttribute("aria-busy", "true");
  button.append(icon(busy ? "refresh" : "at", 14));
  return button;
}
function row(controller, entry, depth) {
  const branch = element("div", "file-tree-branch");
  const item = element("div", "file-tree-row");
  item.style.setProperty("--file-tree-depth", String(depth));
  const main = actionButton("file-tree-main-action", entry.isDirectory ? `展开 ${entry.name}` : `打开 ${entry.name}`, entryAction(controller, entry));
  main.setAttribute("role", "treeitem");
  const expanded = controller.state.expanded.has(entry.path);
  if (entry.isDirectory) main.setAttribute("aria-expanded", String(expanded));
  const chevron = element("span", `file-tree-chevron${expanded ? " is-open" : ""}`);
  if (entry.isDirectory) chevron.append(icon("chevronRight", 12));
  const glyph = element("span", `file-tree-icon${entry.isDirectory ? " is-directory" : ""}`);
  glyph.append(icon(entry.isDirectory ? expanded ? "folderOpen" : "folder" : "file"));
  const name = element("span", "file-tree-name", entry.name);
  const metadata = element("small", "file-tree-metadata", entry.isDirectory && controller.state.loadingDirectories.has(entry.path) ? "加载中…" : entry.isDirectory ? "" : formatFileSize(entry.size));
  main.append(chevron, glyph, name, metadata);
  item.append(main, addButton(controller, entry));
  branch.append(item);
  if (entry.isDirectory && expanded) appendDirectory(branch, controller, entry.path, depth + 1);
  return branch;
}
function appendDirectory(parent, controller, directory, depth) {
  const files = controller.state.filesByDirectory.get(directory);
  const error = controller.state.directoryErrors.get(directory);
  if (error) {
    const notice = errorNotice(error, () => {
      void controller.loadDirectory(directory);
    });
    notice.style.setProperty("--file-tree-depth", String(depth));
    parent.append(notice);
    return;
  }
  if (!files) {
    const loading = loadingPanel(3);
    loading.style.setProperty("--file-tree-depth", String(depth));
    parent.append(loading);
    return;
  }
  for (const entry of files) parent.append(row(controller, entry, depth));
}
function toolbar(controller) {
  const header = element("header", "project-files-toolbar");
  header.append(element("strong", "", "项目文件"));
  const refresh = actionButton("ui-button is-ghost is-icon project-files-refresh", "刷新项目文件", () => controller.refresh());
  const loading = controller.state.loadingDirectories.has("");
  refresh.disabled = loading;
  refresh.title = "刷新";
  if (loading) refresh.setAttribute("aria-busy", "true");
  refresh.append(icon("refresh"));
  header.append(refresh);
  return header;
}
function renderTree(controller) {
  const rootFiles = controller.state.filesByDirectory.get("");
  const rootError = controller.state.directoryErrors.get("");
  const view = element("section", "project-files-view");
  view.append(toolbar(controller));
  if (controller.state.actionError) view.append(errorNotice(controller.state.actionError));
  if (controller.state.actionNotice) view.append(noticePanel(controller.state.actionNotice));
  if (rootError && !rootFiles) {
    view.append(errorPanel(rootError, () => {
      void controller.loadDirectory("");
    }));
    return view;
  }
  if (!rootFiles && controller.state.loadingDirectories.has("")) {
    view.append(loadingPanel());
    return view;
  }
  if (!rootFiles?.length) {
    view.append(emptyPanel(controller.contextKey ? "项目目录为空" : "尚未绑定工作区"));
    return view;
  }
  const tree = element("div", "file-tree");
  tree.setAttribute("aria-label", "项目文件");
  tree.setAttribute("role", "tree");
  for (const entry of rootFiles) tree.append(row(controller, entry, 0));
  view.append(tree);
  return view;
}

// frontend-src/controller.js
function initialState() {
  return {
    actionError: "",
    actionNotice: "",
    addingPaths: /* @__PURE__ */ new Set(),
    comment: "",
    commentLine: null,
    content: "",
    directoryErrors: /* @__PURE__ */ new Map(),
    expanded: /* @__PURE__ */ new Set(),
    fileLoading: false,
    filesByDirectory: /* @__PURE__ */ new Map(),
    loadingDirectories: /* @__PURE__ */ new Set(),
    previewError: "",
    selected: null,
    submittingComment: false
  };
}
function pathRequest(entry) {
  return { path: entry.path, expectedIsDirectory: entry.isDirectory };
}
var ProjectFilesController = class {
  constructor(api) {
    this.api = api;
    this.state = initialState();
    this.contextKey = "";
    this.composerWritable = false;
    this.directoryRequests = /* @__PURE__ */ new Map();
    this.fileRequest = 0;
    this.revision = 0;
    this.root = null;
  }
  async mount(root, context) {
    this.root = root;
    console.info("project-files.mount", { composerWritable: composerWritable(context), workspaceBound: Boolean(workspaceKey(context)) });
    this.applyContext(context, true);
  }
  update(context) {
    this.applyContext(context, false);
  }
  dispose() {
    console.debug("project-files.dispose");
    this.revision += 1;
    this.root = null;
  }
  applyContext(context, initial) {
    const nextKey = workspaceKey(context);
    this.composerWritable = composerWritable(context);
    if (!initial && nextKey === this.contextKey) {
      this.render();
      return;
    }
    this.contextKey = nextKey;
    this.reset();
    void this.loadDirectory("");
  }
  reset() {
    this.revision += 1;
    this.directoryRequests.clear();
    this.fileRequest = 0;
    this.state = initialState();
    this.render();
  }
  refresh() {
    this.reset();
    void this.loadDirectory("");
  }
  render() {
    if (!this.root) return;
    const style = element("style", "", styles);
    const content = this.state.selected ? renderPreview(this) : renderTree(this);
    this.root.replaceChildren(style, content);
  }
  directoryCurrent(directory, request, revision) {
    return this.revision === revision && this.directoryRequests.get(directory) === request;
  }
  fileCurrent(revision, request, selected) {
    return this.revision === revision && this.fileRequest === request && this.state.selected === selected;
  }
  async loadDirectory(directory) {
    const revision = this.revision;
    const request = (this.directoryRequests.get(directory) ?? 0) + 1;
    this.directoryRequests.set(directory, request);
    this.state.loadingDirectories.add(directory);
    this.state.directoryErrors.delete(directory);
    this.render();
    console.info("project-files.directory-list.started", { scope: directory ? "nested" : "root" });
    try {
      const result = await this.api.list(directory);
      if (!this.directoryCurrent(directory, request, revision)) return;
      const entries = fileEntries(result);
      this.state.filesByDirectory.set(directory, entries);
      console.info("project-files.directory-list.completed", { entryCount: entries.length, scope: directory ? "nested" : "root" });
    } catch (error) {
      if (!this.directoryCurrent(directory, request, revision)) return;
      console.error("project-files.directory-list.failed", { errorType: error instanceof Error ? error.name : typeof error, scope: directory ? "nested" : "root" });
      this.state.directoryErrors.set(directory, `列出项目文件失败：${String(error)}`);
    } finally {
      if (this.directoryCurrent(directory, request, revision)) {
        this.state.loadingDirectories.delete(directory);
        this.render();
      }
    }
  }
  async toggleDirectory(entry) {
    if (this.state.expanded.has(entry.path)) {
      this.state.expanded.delete(entry.path);
      this.render();
      return;
    }
    this.state.expanded.add(entry.path);
    this.render();
    if (!this.state.filesByDirectory.has(entry.path)) await this.loadDirectory(entry.path);
  }
  async openFile(entry) {
    const revision = this.revision;
    const request = this.fileRequest + 1;
    this.fileRequest = request;
    this.state.comment = "";
    this.state.commentLine = null;
    this.state.content = "";
    this.state.fileLoading = true;
    this.state.previewError = "";
    this.state.submittingComment = false;
    this.state.selected = entry;
    this.render();
    console.info("project-files.file-read.started", { targetType: "file" });
    try {
      const result = await this.api.read(entry.path);
      if (this.revision !== revision || this.fileRequest !== request) return;
      this.state.content = fileContent(result);
      console.info("project-files.file-read.completed", { characterCount: this.state.content.length });
    } catch (error) {
      if (this.revision !== revision || this.fileRequest !== request) return;
      console.error("project-files.file-read.failed", { errorType: error instanceof Error ? error.name : typeof error });
      this.state.previewError = `读取文件失败：${String(error)}`;
    } finally {
      if (this.revision === revision && this.fileRequest === request) {
        this.state.fileLoading = false;
        this.render();
      }
    }
  }
  closeFile() {
    this.fileRequest += 1;
    this.state.submittingComment = false;
    this.state.comment = "";
    this.state.commentLine = null;
    this.state.selected = null;
    this.render();
  }
  startComment(line) {
    if (!this.composerWritable) return;
    this.state.comment = "";
    this.state.commentLine = line;
    this.render();
  }
  cancelComment() {
    this.state.comment = "";
    this.state.commentLine = null;
    this.render();
  }
  async addPath(entry) {
    if (!this.composerWritable || this.state.addingPaths.has(entry.path)) return;
    const revision = this.revision;
    const addingPaths = this.state.addingPaths;
    addingPaths.add(entry.path);
    this.state.actionError = "";
    this.state.actionNotice = "";
    this.render();
    console.info("project-files.composer-path-add.started", { targetType: entry.isDirectory ? "directory" : "file" });
    try {
      await this.api.addPath(pathRequest(entry));
      if (this.revision !== revision) return;
      console.info("project-files.composer-path-add.completed", { targetType: entry.isDirectory ? "directory" : "file" });
      this.state.actionNotice = `已将“${entry.name}”添加到会话`;
    } catch (error) {
      if (this.revision !== revision) return;
      console.error("project-files.composer-path-add.failed", { errorType: error instanceof Error ? error.name : typeof error, targetType: entry.isDirectory ? "directory" : "file" });
      this.state.actionError = `添加“${entry.name}”失败：${String(error)}`;
    } finally {
      if (this.state.addingPaths === addingPaths) {
        addingPaths.delete(entry.path);
        this.render();
      }
    }
  }
  async submitComment(line, code) {
    if (!this.composerWritable || !this.state.selected || this.state.submittingComment) return;
    const revision = this.revision;
    const request = this.fileRequest;
    const selected = this.state.selected;
    let comment;
    try {
      comment = commentText(this.state.comment);
    } catch (error) {
      this.state.actionError = String(error);
      this.render();
      return;
    }
    try {
      this.state.actionError = "";
      this.state.submittingComment = true;
      this.render();
      console.info("project-files.line-comment-add.started", { line });
      await this.api.addLineComment({
        comment,
        expectedLine: code,
        line,
        path: this.state.selected.path
      });
      if (!this.fileCurrent(revision, request, selected)) return;
      console.info("project-files.line-comment-add.completed", { line });
      this.cancelComment();
    } catch (error) {
      if (!this.fileCurrent(revision, request, selected)) return;
      console.error("project-files.line-comment-add.failed", { errorType: error instanceof Error ? error.name : typeof error, line });
      this.state.actionError = `添加第 ${line} 行评论失败：${String(error)}`;
    } finally {
      if (this.fileCurrent(revision, request, selected)) {
        this.state.submittingComment = false;
        this.render();
      }
    }
  }
};

// frontend-src/index.js
function createProjectFilesController(host) {
  const api = {
    list(directory) {
      return host.request("xsec.files.list", { directory: directory || void 0 });
    },
    read(path) {
      return host.request("xsec.files.read", { path });
    },
    addPath(entry) {
      return host.request("xsec.workspace.composer.path.add", entry);
    },
    addLineComment(comment) {
      return host.request("xsec.workspace.composer.line-comment.add", comment);
    }
  };
  return new ProjectFilesController(api);
}
export function activate(host) {
  console.debug("project-files.activate", { apiVersion: host.apiVersion });
  const controller = createProjectFilesController(host);
  return {
    mount(root, context) {
      return controller.mount(root, context);
    },
    update(context) {
      return controller.update(context);
    },
    dispose() {
      return controller.dispose();
    }
  };
}
