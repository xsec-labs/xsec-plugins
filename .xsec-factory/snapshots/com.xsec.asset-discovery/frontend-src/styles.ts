// 颜色只取宿主推送的 --xsec-* 变量（Desktop 的 themeVars），缺失时回落到 Desktop 默认值。
// 插件不再打包共享组件包，下面的 .xui-* 基础规则与 ui.tsx 中的组件一一对应。
// 每个 --xsec-* 名字都必须在 tests/theme-contract.test.mjs 的白名单里。
const LIGHT = "--xui-canvas:var(--xsec-window-background,#f7f7f8);--xui-surface:var(--xsec-content-surface,#fff);--xui-subtle:var(--xsec-bg-subtle,#f0f0f2);--xui-hover:var(--xsec-bg-hover,#eaeaed);--xui-text:var(--xsec-text-primary,#18181b);--xui-muted:var(--xsec-text-secondary,#62626b);--xui-border:var(--xsec-border-default,#dcdce1);--xui-danger:var(--xsec-status-error,#b42318);--xui-success:var(--xsec-status-success,#187344);--xui-warning:var(--xsec-status-warning,#8a5700)";
const DARK = "--xui-canvas:var(--xsec-window-background,#111113);--xui-surface:var(--xsec-content-surface,#19191c);--xui-subtle:var(--xsec-bg-subtle,#232327);--xui-hover:var(--xsec-bg-hover,#2d2d33);--xui-text:var(--xsec-text-primary,#f4f4f5);--xui-muted:var(--xsec-text-secondary,#a1a1aa);--xui-border:var(--xsec-border-default,#35353c);--xui-danger:var(--xsec-status-error,#ff938a);--xui-success:var(--xsec-status-success,#7ad6a0);--xui-warning:var(--xsec-status-warning,#e9bd70)";

export const styles = `
[data-xui-theme=light] { ${LIGHT}; }
[data-xui-theme=dark] { ${DARK}; }
[data-xui] {
  --xui-primary:var(--xsec-text-accent,#0169cc);
  --xui-on-primary:var(--xsec-on-primary,#fff);
  --xui-font-size:calc(14px * var(--xui-font-scale,1));
  --xui-control-height:40px;
  --xui-duration-fast:var(--xsec-motion-state,120ms);
  --xui-radius-control:var(--xsec-radius-md,8px);
  --xui-radius-panel:var(--xsec-radius-lg,12px);
  --xui-focus:var(--ad-accent);
  --ad-accent:var(--xsec-accent,#015fb8);
  --ad-accent-soft:var(--xui-hover);
  --ad-ring:var(--ad-accent);
  --ad-fill:var(--xui-subtle);
  --ad-fill-hover:var(--xui-hover);
  --ad-fill-pressed:var(--xui-border);
  --ad-hairline:var(--xui-border);
  --ad-mono:ui-monospace,"SF Mono","Cascadia Mono",Consolas,"Liberation Mono",monospace;
  color:var(--xui-text);
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif;
  font-size:var(--xui-font-size);
  line-height:1.45;
  -webkit-font-smoothing:antialiased;
}
[data-xui-density=compact] { --xui-control-height:32px; }
[data-xui-motion=reduced] { --xui-duration-fast:0ms; }
@media (pointer:coarse) { [data-xui] { --xui-control-height:44px; } }
:root { --ad-page:var(--xsec-content-surface,#fff); }
@media (prefers-color-scheme: dark) { :root { --ad-page:var(--xsec-content-surface,#19191c); } }
* { box-sizing:border-box; }
body { margin:0; background:var(--ad-page); }
button, input, select, textarea { font:inherit; }
[hidden] { display:none !important; }
.ad-sr-only { position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0; }
.ad-icon { flex:none; }

.xui-button { display:inline-flex; align-items:center; justify-content:center; gap:6px; min-height:var(--xui-control-height); padding:0 14px; border:1px solid transparent; border-radius:var(--xui-radius-control); font-size:var(--xui-font-size); font-weight:500; line-height:1.2; white-space:nowrap; cursor:pointer; transition:background-color var(--xui-duration-fast),color var(--xui-duration-fast),box-shadow var(--xui-duration-fast); }
.xui-button:disabled { cursor:not-allowed; opacity:.5; }
.xui-button[data-size=sm] { min-height:26px; padding:0 8px; font-size:calc(12px * var(--xui-font-scale,1)); }
.xui-button[data-size=icon] { width:32px; min-height:32px; padding:0; }
.xui-button[data-variant=outline], .xui-button[data-variant=secondary] { background:var(--ad-fill); color:var(--xui-text); }
.xui-button[data-variant=outline]:not(:disabled):hover, .xui-button[data-variant=secondary]:not(:disabled):hover { background:var(--ad-fill-hover); }
.xui-button[data-variant=outline]:not(:disabled):active, .xui-button[data-variant=secondary]:not(:disabled):active { background:var(--ad-fill-pressed); }
.xui-button[data-variant=ghost] { background:transparent; color:var(--xui-text); }
.xui-button[data-variant=ghost]:not(:disabled):hover { background:var(--ad-fill); }
.xui-button[data-variant=primary] { background:var(--xui-primary); color:var(--xui-on-primary); }
.xui-button[data-variant=danger] { background:var(--ad-fill); color:var(--xui-danger); }
.xui-button[data-variant=danger]:not(:disabled):hover { background:var(--ad-fill-hover); }
.xui-dialog-footer .xui-button[data-variant=danger] { background:var(--xui-danger); color:var(--xui-surface); }
.xui-dialog-footer .xui-button[data-variant=danger]:not(:disabled):hover { background:var(--xui-danger); }
.xui-button:focus-visible, .xui-tab:focus-visible, .xui-checkbox:focus-visible { outline:2px solid var(--ad-accent); outline-offset:1px; }
.xui-spinner { flex:none; width:14px; height:14px; border:2px solid currentColor; border-right-color:transparent; border-radius:50%; animation:xui-spin .8s linear infinite; }
@keyframes xui-spin { to { transform:rotate(360deg); } }
[data-xui-motion=reduced] .xui-spinner { animation-duration:2.4s; }

.xui-field { display:grid; gap:6px; min-width:0; }
.xui-label { display:flex; align-items:center; gap:8px; min-width:0; font-weight:500; }
.xui-field-hint { color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); }
.xui-field-error { color:var(--xui-danger); font-size:calc(12px * var(--xui-font-scale,1)); }
.xui-input, .xui-textarea, .xui-select-trigger { box-sizing:border-box; width:100%; min-width:0; min-height:var(--xui-control-height); padding:0 10px; border:1px solid transparent; border-radius:var(--xui-radius-control); background:var(--ad-fill); color:var(--xui-text); font-size:var(--xui-font-size); line-height:1.3; transition:background-color var(--xui-duration-fast),border-color var(--xui-duration-fast),box-shadow var(--xui-duration-fast); }
.xui-textarea { padding:8px 10px; }
.xui-input::placeholder, .xui-textarea::placeholder { color:var(--xui-muted); opacity:.8; }
.xui-input:not(:disabled):hover, .xui-textarea:not(:disabled):hover, .xui-select-trigger:not(:disabled):hover { background:var(--ad-fill-hover); }
.xui-input:focus, .xui-textarea:focus, .xui-select-trigger:focus { outline:0; border-color:var(--ad-accent); background:var(--xui-surface); box-shadow:0 0 0 3px var(--ad-ring); }
.xui-input:disabled, .xui-textarea:disabled, .xui-select-trigger:disabled { cursor:not-allowed; opacity:.5; }
.xui-input[aria-invalid=true], .xui-textarea[aria-invalid=true] { border-color:var(--xui-danger); }
.xui-choice { display:inline-flex; align-items:flex-start; gap:8px; min-width:0; cursor:pointer; }
.xui-checkbox { appearance:none; flex:none; display:grid; place-content:center; width:16px; height:16px; margin:2px 0 0; border:1.5px solid var(--xui-muted); border-radius:4px; background:transparent; }
.xui-checkbox:checked { border-color:var(--xui-primary); background:var(--xui-primary); }
.xui-checkbox:checked::after { width:8px; height:4px; border-left:2px solid var(--xui-on-primary); border-bottom:2px solid var(--xui-on-primary); transform:translateY(-1px) rotate(-45deg); content:""; }
.xui-checkbox:disabled { opacity:.5; }
.xui-dialog-backdrop { position:fixed; inset:0; z-index:50; display:grid; place-items:center; padding:16px; background:rgba(0,0,0,.42); }
.xui-dialog { display:grid; grid-template-rows:auto minmax(0,1fr) auto; width:min(480px,calc(100vw - 32px)); max-height:calc(100vh - 32px); overflow:hidden; border:1px solid var(--ad-hairline); border-radius:var(--xui-radius-panel); background:var(--xui-surface); color:var(--xui-text); box-shadow:0 16px 48px rgba(0,0,0,.28); }
.xui-dialog-header { display:flex; align-items:center; justify-content:space-between; gap:12px; min-width:0; padding:14px 14px 0 22px; }
.xui-dialog-title { min-width:0; margin:0; overflow-wrap:anywhere; font-size:calc(16px * var(--xui-font-scale,1)); font-weight:600; line-height:1.4; }
.xui-dialog-content { min-width:0; min-height:0; overflow:auto; padding:14px 22px 18px; }
.xui-dialog-footer { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:8px; padding:12px 22px; border-top:1px solid var(--ad-hairline); }
.xui-tabs { display:grid; gap:16px; min-width:0; }
.xui-tabs-list { display:flex; gap:24px; min-width:0; overflow-x:auto; border-bottom:1px solid var(--ad-hairline); }
.xui-tab { position:relative; display:inline-flex; align-items:center; min-height:36px; padding:0 0 10px; border:0; background:transparent; color:var(--xui-muted); font-size:var(--xui-font-size); font-weight:500; white-space:nowrap; cursor:pointer; }
.xui-tab:not([data-active]):hover { color:var(--xui-text); }
.xui-tab[data-active] { color:var(--xui-text); font-weight:600; }
.xui-tab-indicator { position:absolute; right:0; bottom:-1px; left:0; height:2px; border-radius:2px; background:var(--ad-accent); }
.xui-tab-panel { min-width:0; }
.xui-badge { display:inline-flex; align-items:center; gap:4px; max-width:100%; padding:1px 8px; border-radius:999px; background:var(--ad-fill); color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); font-weight:600; line-height:18px; white-space:nowrap; }
.xui-badge[data-tone=success] { color:var(--xui-success); }
.xui-badge[data-tone=danger] { color:var(--xui-danger); }
.xui-badge[data-tone=warning] { color:var(--xui-warning); }
.xui-table-scroll { max-width:100%; overflow-x:auto; border:1px solid var(--ad-hairline); border-radius:var(--xui-radius-panel); background:var(--xui-surface); }
.xui-table { width:100%; border-collapse:separate; border-spacing:0; font-size:var(--xui-font-size); }
.xui-table-cell { padding:8px 12px; border-bottom:1px solid var(--ad-hairline); text-align:left; vertical-align:middle; white-space:nowrap; }
.xui-table-head .xui-table-cell { color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); font-weight:600; }
.xui-table tbody .xui-table-row:last-child .xui-table-cell { border-bottom:0; }
.xui-table tbody .xui-table-row:hover { background:var(--ad-fill); }
.xui-table-row[data-selected=true], .xui-table tbody .xui-table-row[data-selected=true]:hover { background:var(--ad-accent-soft); }
.xui-ellipsis { display:block; max-width:280px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.xui-table td.ellipsis { font-family:var(--ad-mono); font-size:calc(13px * var(--xui-font-scale,1)); }
.xui-table td.ellipsis strong { font-weight:500; }
.xui-empty { display:grid; justify-items:center; gap:10px; padding:40px 24px; color:var(--xui-muted); text-align:center; }
.xui-empty strong { color:var(--xui-text); font-weight:500; }
.xui-empty p { margin:0; }
.xui-error { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; margin:12px 0; padding:12px 14px; border:1px solid var(--xui-danger); border-radius:var(--xui-radius-control); background:var(--ad-fill); color:var(--xui-text); }
.xui-error strong { color:var(--xui-danger); }
.xui-error p { margin:4px 0 0; overflow-wrap:anywhere; }

.ad-app { min-height:100vh; padding:16px 20px 24px; color:var(--xui-text); background:var(--xui-surface); }
.ad-header, .ad-toolbar, .ad-console-header, .ad-section-title, .ad-actions, .ad-filter-row, .ad-form-actions { display:flex; align-items:center; gap:8px; }
.ad-header { justify-content:space-between; gap:16px; margin-bottom:8px; }
.ad-header-copy { display:flex; align-items:baseline; flex-wrap:wrap; gap:4px 16px; min-width:0; }
.ad-title { margin:0; font-size:calc(18px * var(--xui-font-scale,1)); font-weight:600; line-height:32px; letter-spacing:-.01em; }
.ad-kpis { display:flex; flex-wrap:wrap; gap:4px 14px; color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); }
.ad-kpis strong { margin-left:2px; color:var(--xui-text); font-weight:600; font-variant-numeric:tabular-nums; }
.ad-kpis .live strong { color:var(--ad-accent); }
.ad-kpis .failed strong { color:var(--xui-danger); }
.ad-description, .ad-muted { color:var(--xui-muted); }
.ad-description { margin:2px 0 0; font-size:calc(12px * var(--xui-font-scale,1)); }
.ad-toast { margin:0 0 8px; padding:6px 10px; border-radius:var(--xui-radius-control); background:var(--ad-fill); color:var(--xui-success); font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-form-note { margin:0 0 12px; font-size:calc(12px * var(--xui-font-scale,1)); }
.ad-runs, .ad-assets { margin-top:0; min-width:0; }
.ad-toolbar, .ad-filter-row { flex-wrap:wrap; margin-bottom:12px; }
.ad-toolbar { justify-content:space-between; }
.xui-input.ad-search { width:300px; max-width:100%; }
.ad-status-tabs { display:inline-flex; flex:none; flex-wrap:wrap; max-width:100%; gap:2px; padding:2px; border-radius:var(--xui-radius-control); background:var(--ad-fill); }
.xui-button.ad-status-tab { gap:6px; min-height:28px; height:28px; padding:0 10px; border-radius:calc(var(--xui-radius-control) - 2px); background:transparent; color:var(--xui-muted); font-size:calc(13px * var(--xui-font-scale,1)); }
.xui-button.ad-status-tab:not(:disabled):hover { background:transparent; color:var(--xui-text); }
.xui-button.ad-status-tab strong { font-weight:400; font-variant-numeric:tabular-nums; opacity:.75; }
.xui-button.ad-status-tab.active, .xui-button.ad-status-tab.active:not(:disabled):hover { background:var(--xui-surface); color:var(--xui-text); box-shadow:0 0 0 1px var(--ad-hairline),0 1px 2px rgba(0,0,0,.08); }
.ad-master-detail { display:grid; grid-template-columns:minmax(260px,30%) minmax(0,1fr); min-height:560px; border:1px solid var(--ad-hairline); border-radius:var(--xui-radius-panel); overflow:hidden; background:var(--xui-surface); }
.ad-run-list { min-width:0; min-height:0; padding:6px; border-right:1px solid var(--ad-hairline); overflow:auto; }
.ad-run-list [role=listbox] { display:grid; gap:2px; grid-template-columns:minmax(0,1fr); }
.xui-button.ad-run-card { display:block; width:100%; min-width:0; height:auto; padding:10px 12px; border:0; border-radius:var(--xui-radius-control); color:var(--xui-text); background:transparent; font-weight:400; text-align:left; white-space:normal; }
.xui-button.ad-run-card:not(:disabled):hover { background:var(--ad-fill); }
.xui-button.ad-run-card.active, .xui-button.ad-run-card.active:not(:disabled):hover { background:var(--ad-accent-soft); }
.xui-button.ad-run-card:focus-visible { outline-offset:-2px; }
.ad-run-card-title, .ad-metadata { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; min-width:0; }
.ad-run-card-title strong { min-width:0; overflow:hidden; font-weight:600; text-overflow:ellipsis; white-space:nowrap; }
.ad-run-card p { margin:4px 0; overflow:hidden; color:var(--xui-muted); text-overflow:ellipsis; white-space:nowrap; font:calc(12px * var(--xui-font-scale,1))/1.5 var(--ad-mono); }
.ad-run-outcome { display:block; margin:0 0 4px; overflow:hidden; color:var(--xui-danger); text-overflow:ellipsis; white-space:nowrap; font-size:calc(12px * var(--xui-font-scale,1)); }
.ad-metadata { color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); font-variant-numeric:tabular-nums; }
.ad-console { min-width:0; overflow:auto; }
.ad-console-header { flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:16px; padding:14px 16px 12px; border-bottom:1px solid var(--ad-hairline); }
.ad-console-header h2 { min-width:0; margin:0; overflow:hidden; font-size:calc(15px * var(--xui-font-scale,1)); font-weight:600; line-height:24px; text-overflow:ellipsis; white-space:nowrap; }
.ad-console-header > div { min-width:0; }
.ad-console-header .ad-run-card-title { justify-content:flex-start; }
.ad-console-header .ad-actions { flex:none; flex-wrap:wrap; }
.ad-console-body { display:grid; grid-template-columns:minmax(0,1fr); gap:16px; padding:16px; }
.ad-flow { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:0; padding:2px 0; }
.ad-flow-card { position:relative; min-width:0; padding-right:12px; --ad-stage:var(--xui-muted); }
.ad-flow-card::after { content:""; position:absolute; top:10px; left:28px; right:8px; height:2px; border-radius:2px; background:var(--ad-hairline); }
.ad-flow-card:last-child::after { display:none; }
.ad-flow-card.done::after { background:var(--xui-success); }
.ad-stage-mark { display:grid; place-items:center; width:22px; height:22px; margin-bottom:8px; border-radius:50%; background:var(--ad-fill); color:var(--xui-muted); }
.ad-flow-card.pending .ad-stage-mark { background:transparent; box-shadow:inset 0 0 0 1.5px var(--xui-muted); }
.ad-flow-card.done .ad-stage-mark { background:var(--xui-success); color:var(--xui-surface); }
.ad-flow-card.failed .ad-stage-mark { background:var(--xui-danger); color:var(--xui-surface); }
.ad-flow-card.active .ad-stage-mark { background:var(--ad-accent-soft); box-shadow:inset 0 0 0 1.5px var(--ad-accent); }
.ad-flow-card.active .ad-stage-mark::before { content:""; width:8px; height:8px; border-radius:50%; background:var(--ad-accent); animation:ad-pulse 1.6s ease-in-out infinite; }
.ad-flow-card.active .ad-stage-mark svg { display:none; }
.ad-flow-card strong, .ad-flow-card small { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ad-flow-card strong { font-weight:600; font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-flow-card.pending strong, .ad-flow-card.skipped strong { color:var(--xui-muted); font-weight:500; }
.ad-flow-card.failed strong { color:var(--xui-danger); }
.ad-flow-card small { margin-top:2px; color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); font-variant-numeric:tabular-nums; }
.ad-section { min-width:0; border:1px solid var(--ad-hairline); border-radius:var(--xui-radius-panel); background:var(--xui-surface); }
.ad-section-title { flex-wrap:wrap; justify-content:space-between; min-height:40px; padding:4px 8px 0 14px; font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-section-title strong { font-weight:600; }
.ad-section-title > span { display:flex; align-items:center; padding-right:6px; }
.ad-section-body { min-width:0; padding:6px 14px 14px; }
.ad-split { display:grid; grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr); gap:16px; }
.ad-code { max-height:260px; margin:0; overflow:auto; padding:10px 12px; border-radius:var(--xui-radius-control); color:var(--xui-text); background:var(--ad-fill); font:calc(12px * var(--xui-font-scale,1))/1.6 var(--ad-mono); white-space:pre-wrap; word-break:break-word; }
.ad-live { display:inline-flex; align-items:center; gap:6px; color:var(--ad-accent); font-size:calc(12px * var(--xui-font-scale,1)); font-weight:500; }
.ad-live::before { content:""; width:6px; height:6px; border-radius:50%; background:currentColor; animation:ad-pulse 1.6s ease-in-out infinite; }
.ad-process { display:grid; gap:10px; max-height:360px; overflow:auto; }
.ad-process-wrap { display:grid; gap:8px; min-width:0; }
.ad-process-live { margin:0; }
.ad-new-records { justify-self:end; }
.ad-message { min-width:0; padding:0 0 0 12px; border-left:2px solid var(--ad-hairline); }
.ad-message pre { margin:0; overflow:auto; color:var(--xui-text); font:inherit; line-height:1.6; white-space:pre-wrap; word-break:break-word; }
.ad-message pre + pre { margin-top:4px; }
.ad-message pre.ad-thought { color:var(--xui-muted); font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-tool { min-width:0; border-radius:var(--xui-radius-control); background:var(--ad-fill); }
.ad-tool summary { display:flex; align-items:center; gap:8px; min-height:32px; padding:0 10px; border-radius:var(--xui-radius-control); cursor:pointer; list-style:none; font-size:calc(12px * var(--xui-font-scale,1)); }
.ad-tool summary::-webkit-details-marker { display:none; }
.ad-tool summary::before { content:""; flex:none; width:6px; height:6px; margin:0 3px; border-right:1.5px solid var(--xui-muted); border-bottom:1.5px solid var(--xui-muted); transform:rotate(-45deg); transition:transform var(--xui-duration-fast); }
.ad-tool[open] summary::before { transform:rotate(45deg); }
.ad-tool summary:hover { background:var(--ad-fill); }
.ad-tool summary:focus-visible { outline:2px solid var(--ad-accent); outline-offset:-2px; }
.ad-tool-name { min-width:0; overflow:hidden; font-family:var(--ad-mono); text-overflow:ellipsis; white-space:nowrap; }
.ad-tool-status { flex:none; margin-left:auto; color:var(--xui-muted); }
.ad-tool .ad-code { max-height:180px; background:var(--xui-surface); }
.ad-tool-value { padding:0 10px 10px; }
.ad-tool-value > strong { display:block; margin-bottom:4px; color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); font-weight:500; }
.ad-inspector { display:grid; grid-template-columns:minmax(88px,max-content) minmax(0,1fr); gap:8px 16px; margin:0; font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-inspector dt { color:var(--xui-muted); }
.ad-inspector dd { min-width:0; margin:0; overflow-wrap:anywhere; font-variant-numeric:tabular-nums; user-select:text; -webkit-user-select:text; }
.ad-inspector dd.mono { font-family:var(--ad-mono); }
.ad-filter-row > .xui-select-trigger { width:168px; }
.ad-filter-row > .xui-input { width:240px; max-width:100%; }
.ad-pagination { display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:8px; margin-top:12px; color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); font-variant-numeric:tabular-nums; }
.ad-pagination > .xui-select-trigger { width:112px; }
.ad-error { display:grid; justify-items:center; gap:8px; padding:40px 24px; color:var(--xui-danger); text-align:center; }
.ad-notice { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:8px 12px; border:1px solid var(--xui-warning); border-radius:var(--xui-radius-control); color:var(--xui-text); background:var(--ad-fill); font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-notice .xui-button { margin:-2px -6px -2px 0; flex:none; }
.ad-assets > .ad-notice { margin-bottom:12px; }
.ad-textarea { min-height:132px; font-family:var(--ad-mono); font-size:calc(13px * var(--xui-font-scale,1)); resize:vertical; }
.ad-field-error { margin:8px 0 0; color:var(--xui-danger); font-size:calc(13px * var(--xui-font-scale,1)); }
.ad-confirm-detail { margin:0; color:var(--xui-muted); line-height:1.6; }
.ad-shared-dialog { width:min(600px,calc(100vw - 32px)); }
.ad-shared-dialog .xui-field { margin-bottom:14px; }
.ad-shared-dialog .ad-notice { margin-top:12px; }
.ad-settings { max-width:720px; }
.ad-settings .ad-title { margin-bottom:12px; }
.ad-settings-groups { display:grid; grid-template-columns:minmax(0,1fr); gap:16px; }
.ad-group { display:grid; grid-template-columns:minmax(0,1fr); gap:14px; padding:16px; border:1px solid var(--ad-hairline); border-radius:var(--xui-radius-panel); background:var(--xui-surface); }
.ad-group h2 { margin:0; font-size:calc(14px * var(--xui-font-scale,1)); font-weight:600; }
.ad-credential { display:grid; grid-template-columns:minmax(0,1fr) auto auto; gap:8px; align-items:center; }
.ad-credential .xui-button { min-height:var(--xui-control-height); padding:0 12px; font-size:var(--xui-font-size); }
.ad-credential-label { display:inline-flex; align-items:center; gap:8px; }
.ad-resolved { display:grid; grid-template-columns:max-content minmax(0,1fr); gap:4px 12px; margin:0; color:var(--xui-muted); font-size:calc(12px * var(--xui-font-scale,1)); }
.ad-resolved dd { margin:0; overflow-wrap:anywhere; font-family:var(--ad-mono); }
@keyframes ad-pulse { 50% { opacity:.35; } }
[data-xui-motion=reduced] .ad-live::before, [data-xui-motion=reduced] .ad-flow-card.active .ad-stage-mark::before { animation:none; }
@media (prefers-reduced-motion: reduce) { .ad-live::before, .ad-flow-card.active .ad-stage-mark::before { animation:none; } }
@media (max-width: 900px) { .ad-master-detail, .ad-split { grid-template-columns:minmax(0,1fr); } .ad-master-detail { min-height:0; } .ad-run-list { max-height:300px; border-right:0; border-bottom:1px solid var(--ad-hairline); } }
@media (max-width: 620px) { .ad-app { padding:12px; } .ad-header, .ad-console-header { flex-wrap:wrap; } .ad-filter-row > .xui-select-trigger { flex:1 1 150px; min-width:0; width:auto; } .ad-filter-row > .xui-input { flex:1 1 220px; width:auto; } .ad-flow { grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px 0; } .ad-flow-card:nth-child(2n)::after { display:none; } .ad-credential { grid-template-columns:minmax(0,1fr); } .ad-actions { flex-wrap:wrap; } .ad-pagination { justify-content:flex-start; } }
/* 只有支持颜色混合的 WebView 才读这里；不支持时整块跳过，上面的实心回退即为显示值。 */
@supports (color: color-mix(in srgb, red 50%, blue)) {
  [data-xui] {
    --ad-accent-soft:color-mix(in srgb,var(--xui-primary) 12%,transparent);
    --ad-ring:color-mix(in srgb,var(--xui-primary) 26%,transparent);
    --ad-fill:color-mix(in srgb,var(--xui-text) 6%,transparent);
    --ad-fill-hover:color-mix(in srgb,var(--xui-text) 9%,transparent);
    --ad-fill-pressed:color-mix(in srgb,var(--xui-text) 13%,transparent);
    --ad-hairline:color-mix(in srgb,var(--xui-text) 10%,transparent);
  }
  .xui-button[data-variant=primary]:not(:disabled):hover { background:color-mix(in srgb,var(--xui-primary) 90%,#000); }
  .xui-button[data-variant=primary]:not(:disabled):active { background:color-mix(in srgb,var(--xui-primary) 80%,#000); }
  .xui-button[data-variant=danger]:not(:disabled):hover { background:color-mix(in srgb,var(--xui-danger) 12%,transparent); }
  .xui-dialog-footer .xui-button[data-variant=danger]:not(:disabled):hover { background:color-mix(in srgb,var(--xui-danger) 88%,var(--xui-text)); }
  .xui-checkbox { border:1.5px solid color-mix(in srgb,var(--xui-text) 30%,transparent); }
  .xui-badge[data-tone=success] { background:color-mix(in srgb,var(--xui-success) 12%,transparent); }
  .xui-badge[data-tone=danger] { background:color-mix(in srgb,var(--xui-danger) 12%,transparent); }
  .xui-badge[data-tone=warning] { background:color-mix(in srgb,var(--xui-warning) 14%,transparent); }
  .xui-error { border-color:color-mix(in srgb,var(--xui-danger) 30%,transparent); background:color-mix(in srgb,var(--xui-danger) 8%,transparent); }
  .ad-toast { background:color-mix(in srgb,var(--xui-success) 10%,transparent); }
  .ad-flow-card.done::after { background:color-mix(in srgb,var(--xui-success) 45%,transparent); }
  .ad-flow-card.pending .ad-stage-mark { box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--xui-text) 22%,transparent); }
  .ad-notice { border-color:color-mix(in srgb,var(--xui-warning) 32%,transparent); background:color-mix(in srgb,var(--xui-warning) 8%,transparent); }
}
`;
