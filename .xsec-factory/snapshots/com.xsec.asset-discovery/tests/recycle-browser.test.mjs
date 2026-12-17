import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { launchChrome, startLoopbackServer } from "./chrome-harness.mjs";

const MAX_STATE_BYTES = 16 * 1024;
const SECRET_VALUES = {
  hunter: "HUNTER-REDLINE-SECRET-98765",
  fofa: "FOFA-REDLINE-SECRET-54321",
  tianyan: "TIANYAN-REDLINE-SECRET-11223",
};

function createBackendState() {
  return {
    settings: {
      provider: "hunter",
      hunterApiBaseUrl: "https://hunter.qianxin.com",
      fofaApiBaseUrl: "https://fofa.info",
      hunterSkillPath: "/default/hunter",
      fofaSkillPath: "/default/fofa",
      resolvedHunterSkillPath: "/default/hunter",
      resolvedFofaSkillPath: "/default/fofa",
      hunterApiKeyConfigured: true,
      fofaApiKeyConfigured: true,
      tianyanApiKeyConfigured: true,
    },
    runs: [
      {
        id: "run-1", name: "Alpha Run", provider: "hunter", scope_prompt: "*.alpha.example",
        status: "running", total: 3, created_at: 1700000000000, updated_at: 1700000010000,
        finished_at: null, terminal_reason: null, failure_code: null, failure_message: null,
      },
      {
        id: "run-2", name: "Beta Example", provider: "fofa", scope_prompt: "*.beta.example",
        status: "completed", total: 5, created_at: 1700000020000, updated_at: 1700000030000,
        finished_at: 1700000030000, terminal_reason: "completed", failure_code: null, failure_message: null,
      },
    ],
    assets: [
      {
        id: "asset-1", run_id: "run-2", type: "host", raw_value: "https://api.beta.example",
        normalized_value: "https://api.beta.example", scheme: "https", host: "api.beta.example",
        port: 443, path_prefix: null, source_provider: "hunter", imported_project_ids: ["proj-alpha"],
        imported: true, imported_at: 1700000035000, created_at: 1700000031000,
      },
    ],
  };
}

function handleRpc(backend, method, params) {
  if (method === "xsec.asset-discovery.defaults.get") return { approval_mode: "auto" };
  if (method === "xsec.asset-discovery.runs.list") return backend.runs;
  if (method === "xsec.asset-discovery.runs.execution.get") {
    return { run: backend.runs.find((item) => item.id === params.runId) ?? backend.runs[0], session: null };
  }
  if (method === "xsec.asset-discovery.runs.logs.list") return { lines: [], next_cursor: null };
  if (method === "xsec.asset-discovery.assets.list") return { items: backend.assets, total: backend.assets.length };
  if (method === "xsec.asset-discovery.settings.get") return backend.settings;
  if (method === "xsec.asset-discovery.settings.set") {
    backend.settings = { ...backend.settings, ...params };
    return backend.settings;
  }
  if (method === "xsec.asset-discovery.credentials.set" || method === "xsec.asset-discovery.credentials.clear") return { ok: true };
  if (method === "xsec.asset-discovery.runs.start") return { collection_run_id: "run-3", process: { id: "proc-3" } };
  throw new Error(`Unexpected RPC method: ${method}`);
}

let backend;
let httpServer;
let chrome;

before(async () => {
  backend = createBackendState();
  httpServer = await startLoopbackServer((method, params) => handleRpc(backend, method, params));
  chrome = await launchChrome(`${httpServer.baseUrl}/harness.html`);
});

after(async () => {
  try {
    if (chrome) await chrome.close();
  } finally {
    if (httpServer) await httpServer.close();
  }
});

test("route page persists and restores filters, selection, asset pool filters, and collect draft across recycle", async () => {
  const result = await chrome.evaluate(`(async () => {
    const { activate, createHost, setInput, setSelect, sleep, waitFor } = window.__harness;
    const root = document.getElementById("mount");
    const routeContext = { kind: "route", projectId: "proj-alpha", route: { id: "asset-discovery" } };
    const first = createHost(routeContext, undefined);
    const controller1 = activate(first.host);
    controller1.mount(root);

    await waitFor(() => root.textContent.includes("Beta Example"), "runs list loaded");
    [...root.querySelectorAll(".ad-status-tab")].find((btn) => btn.textContent.includes("完成")).click();
    await sleep(30);
    setInput(root.querySelector('input[aria-label="搜索收集任务"]'), "Beta");
    await sleep(30);
    (await waitFor(() => [...root.querySelectorAll('[role="option"]')].find((el) => el.textContent.includes("Beta Example")), "beta run")).click();
    await sleep(30);

    [...root.querySelectorAll('[role="tab"]')].find((tab) => tab.textContent.includes("资产池")).click();
    await waitFor(() => root.querySelector('select[aria-label="数据源筛选"]'), "asset toolbar");
    setSelect(root.querySelector('select[aria-label="数据源筛选"]'), "hunter");
    setInput(root.querySelector('input[aria-label="资产 Host 搜索"]'), "api.beta.example");
    await sleep(30);
    [...root.querySelectorAll(".ad-filter-row button")].find((btn) => btn.textContent.trim() === "搜索").click();
    setSelect(root.querySelector('select[aria-label="导入状态筛选"]'), "imported");
    await waitFor(() => root.querySelector('select[aria-label="每页资产数量"]'), "asset pagination");
    setSelect(root.querySelector('select[aria-label="每页资产数量"]'), "25");
    await sleep(40);

    [...root.querySelectorAll("button")].find((btn) => btn.textContent.includes("启动资产收集")).click();
    const dialog = await waitFor(() => root.querySelector('[role="dialog"]'), "collect modal");
    const modalFields = [...dialog.querySelectorAll("input, select, textarea")];
    setInput(modalFields[0], "Nightly Scope");
    setSelect(modalFields[1], "fofa");
    setInput(modalFields[2], "*.beta.example");
    setInput(modalFields[3], "/tmp/beta-work");
    await sleep(40);

    const evictedSnapshot = controller1.serializeState();
    const lastBeforeEvict = first.stateCalls.at(-1);
    controller1.dispose();

    const second = createHost(routeContext, JSON.parse(JSON.stringify(evictedSnapshot)));
    const controller2 = activate(second.host);
    controller2.mount(root);
    const restoredDialog = await waitFor(() => root.querySelector('[role="dialog"]'), "restored collect modal");
    await sleep(80);
    const restoredFields = [...restoredDialog.querySelectorAll("input, select, textarea")];
    const restoredModalValues = {
      name: restoredFields[0].value, provider: restoredFields[1].value,
      prompt: restoredFields[2].value, workdir: restoredFields[3].value,
    };
    const restoredDirtyOnMount = second.stateCalls.at(-1)?.dirty;
    const restoredAssetValues = {
      provider: root.querySelector('select[aria-label="数据源筛选"]').value,
      query: root.querySelector('input[aria-label="资产 Host 搜索"]').value,
      imported: root.querySelector('select[aria-label="导入状态筛选"]').value,
      pageSize: root.querySelector('select[aria-label="每页资产数量"]')?.value,
    };

    [...restoredDialog.querySelectorAll("button")].find((btn) => btn.textContent.trim() === "取消").click();
    await sleep(40);
    const afterCloseSnapshot = controller2.serializeState();
    const afterCloseDirty = second.stateCalls.at(-1)?.dirty;

    [...root.querySelectorAll('[role="tab"]')].find((tab) => tab.textContent.includes("收集操作台")).click();
    await sleep(40);
    const restoredRunsState = {
      query: root.querySelector('input[aria-label="搜索收集任务"]').value,
      activeFilter: root.querySelector(".ad-status-tab.active")?.textContent || "",
      selectedRunTitle: root.querySelector(".ad-console-header h2")?.textContent || "",
    };
    controller2.dispose();
    return {
      evictedSnapshot, lastBeforeEvict, restoredModalValues, restoredDirtyOnMount,
      restoredAssetValues, afterCloseSnapshot, afterCloseDirty, restoredRunsState,
    };
  })()`);

  assert.equal(result.evictedSnapshot.version, 1);
  assert.equal(result.evictedSnapshot.kind, "route");
  assert.equal(result.evictedSnapshot.projectId, "proj-alpha");
  assert.ok(Buffer.byteLength(JSON.stringify(result.evictedSnapshot), "utf8") < MAX_STATE_BYTES);
  assert.equal(result.lastBeforeEvict.dirty, true);
  assert.equal(result.restoredDirtyOnMount, true);
  assert.deepEqual(result.restoredModalValues, {
    name: "Nightly Scope", provider: "fofa", prompt: "*.beta.example", workdir: "/tmp/beta-work",
  });
  assert.deepEqual(result.restoredAssetValues, {
    provider: "hunter", query: "api.beta.example", imported: "imported", pageSize: "25",
  });
  assert.equal(result.afterCloseDirty, false);
  assert.equal(result.afterCloseSnapshot.collectDraft, undefined);
  assert.equal(result.restoredRunsState.query, "Beta");
  assert.match(result.restoredRunsState.activeFilter, /完成/);
  assert.equal(result.restoredRunsState.selectedRunTitle, "Beta Example");
});

test("route page handles corrupt state, wrong projectId, and legacy hosts without getState/setState", async () => {
  const result = await chrome.evaluate(`(async () => {
    const { activate, createHost, sleep } = window.__harness;
    const root = document.getElementById("mount");
    const wrong = createHost(
      { kind: "route", projectId: "proj-alpha" },
      { version: 1, kind: "route", projectId: "proj-other", tab: "assets", collectDraft: { open: true, prompt: "wrong" } },
    );
    const c1 = activate(wrong.host);
    c1.mount(root);
    await sleep(60);
    const wrongProjectResult = { hasDialog: Boolean(root.querySelector('[role="dialog"]')), snapshot: c1.serializeState() };
    c1.dispose();

    const c2 = activate({
      context: { kind: "route" },
      request: (method, params) => window.__harness.rpc(method, params),
      onTheme: () => ({ dispose() {} }),
    });
    c2.mount(root);
    await sleep(60);
    const legacyResult = { renderedTitle: root.querySelector(".ad-title")?.textContent || "", snapshot: c2.serializeState() };
    c2.dispose();
    return { wrongProjectResult, legacyResult };
  })()`);

  assert.equal(result.wrongProjectResult.hasDialog, false);
  assert.equal(result.wrongProjectResult.snapshot.tab, "runs");
  assert.equal(result.wrongProjectResult.snapshot.projectId, "proj-alpha");
  assert.equal(result.wrongProjectResult.snapshot.collectDraft, undefined);
  assert.equal(result.legacyResult.renderedTitle, "资产发现");
  assert.equal(result.legacyResult.snapshot.version, 1);
  assert.equal(result.legacyResult.snapshot.kind, "route");
});

test("settings page restores non-secret drafts, NEVER leaks credentials into setState/serializeState, and clears state on save", async () => {
  const secretsJson = JSON.stringify(SECRET_VALUES);
  const result = await chrome.evaluate(`(async () => {
    const secrets = ${secretsJson};
    const { activate, createHost, setInput, setSelect, sleep, waitFor } = window.__harness;
    const settingsContext = { kind: "settings-page", settings: { id: "asset-discovery", page: "asset-discovery" } };
    const root = document.getElementById("mount");
    const first = createHost(settingsContext, undefined);
    const controller1 = activate(first.host);
    controller1.mount(root);

    await waitFor(() => root.querySelectorAll('input[type="password"]').length === 3, "settings form loaded");
    const initialSerialized = controller1.serializeState();

    // Red-line check 1: typing secrets on a clean form must not call setState or populate serializeState.
    const passwordInputs = [...root.querySelectorAll('input[type="password"]')];
    setInput(passwordInputs[0], secrets.hunter);
    setInput(passwordInputs[1], secrets.fofa);
    setInput(passwordInputs[2], secrets.tianyan);
    await sleep(50);
    const serializedAfterSecretsOnly = controller1.serializeState();
    const stateCallsAfterSecretsOnly = first.stateCalls.length;

    // Red-line check 2: editing non-secret fields while secrets are typed must persist only non-secret fields.
    const sourceSection = root.querySelector('section[aria-labelledby="ad-settings-source"]');
    const textInputs = [...sourceSection.querySelectorAll("input")];
    setSelect(sourceSection.querySelector("select"), "fofa");
    setInput(textInputs[0], "https://hunter.draft.example");
    setInput(textInputs[1], "https://fofa.draft.example");
    setInput(textInputs[2], "/draft/hunter-skill");
    setInput(textInputs[3], "/draft/fofa-skill");
    await sleep(50);
    const dirtySnapshot = controller1.serializeState();
    const firstStateCalls = [...first.stateCalls];
    controller1.dispose();

    // Recycle into a fresh WebView and verify non-secret fields restore while password fields stay empty.
    const second = createHost(settingsContext, JSON.parse(JSON.stringify(dirtySnapshot)));
    const controller2 = activate(second.host);
    controller2.mount(root);
    await waitFor(() => root.querySelectorAll('input[type="password"]').length === 3, "restored settings form");
    await sleep(60);
    const restoredSection = root.querySelector('section[aria-labelledby="ad-settings-source"]');
    const restoredTextInputs = [...restoredSection.querySelectorAll("input")];
    const restoredValues = {
      provider: restoredSection.querySelector("select").value,
      hunterApiBaseUrl: restoredTextInputs[0].value,
      fofaApiBaseUrl: restoredTextInputs[1].value,
      hunterSkillPath: restoredTextInputs[2].value,
      fofaSkillPath: restoredTextInputs[3].value,
      passwords: [...root.querySelectorAll('input[type="password"]')].map((el) => el.value),
    };
    const restoredDirtyFlag = second.stateCalls.at(-1)?.dirty;

    // Save settings and verify state is cleared via setState(undefined, { dirty: false }).
    [...restoredSection.querySelectorAll("button")].find((btn) => btn.textContent.trim() === "保存设置").click();
    await waitFor(() => root.textContent.includes("设置已保存"), "settings saved notice");
    await sleep(40);
    const afterSaveSerialized = controller2.serializeState();
    const lastCall = second.stateCalls.at(-1);
    const afterSaveLastCall = { cleared: lastCall ? lastCall.value === undefined : false, dirty: lastCall?.dirty };
    controller2.dispose();
    return {
      initialSerialized, serializedAfterSecretsOnly, stateCallsAfterSecretsOnly,
      dirtySnapshot, firstStateCalls, restoredValues, restoredDirtyFlag, afterSaveSerialized, afterSaveLastCall,
    };
  })()`);

  assert.equal(result.initialSerialized, undefined);
  assert.equal(result.serializedAfterSecretsOnly, undefined);
  assert.equal(result.stateCallsAfterSecretsOnly, 0);
  assert.deepEqual(result.dirtySnapshot, {
    version: 1,
    kind: "settings",
    draftFields: {
      provider: "fofa",
      hunterApiBaseUrl: "https://hunter.draft.example",
      fofaApiBaseUrl: "https://fofa.draft.example",
      hunterSkillPath: "/draft/hunter-skill",
      fofaSkillPath: "/draft/fofa-skill",
    },
  });

  const allSerializedPayloads = JSON.stringify({ dirtySnapshot: result.dirtySnapshot, firstStateCalls: result.firstStateCalls });
  for (const secret of Object.values(SECRET_VALUES)) {
    assert.equal(allSerializedPayloads.includes(secret), false, `Credential secret leaked: ${secret}`);
  }
  assert.doesNotMatch(allSerializedPayloads, /apiKey|credential|password|secret|token/i);

  assert.deepEqual(result.restoredValues, {
    provider: "fofa",
    hunterApiBaseUrl: "https://hunter.draft.example",
    fofaApiBaseUrl: "https://fofa.draft.example",
    hunterSkillPath: "/draft/hunter-skill",
    fofaSkillPath: "/draft/fofa-skill",
    passwords: ["", "", ""],
  });
  assert.equal(result.restoredDirtyFlag, true);
  assert.equal(result.afterSaveSerialized, undefined);
  assert.deepEqual(result.afterSaveLastCall, { cleared: true, dirty: false });
  assert.equal(backend.settings.hunterApiBaseUrl, "https://hunter.draft.example");
});
