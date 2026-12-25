import { test } from "node:test";
import assert from "node:assert/strict";
import { loadFrontendModule } from "./frontend-module.mjs";

const state = await loadFrontendModule("recycle-state.ts");
const {
  MAX_RECYCLE_STATE_BYTES,
  RECYCLE_STATE_VERSION,
  createRouteStateSnapshot,
  createSettingsStateSnapshot,
  extractContextProjectId,
  isCollectDraftDirty,
  isSettingsDraftDirty,
  mergeRestoredSettingsDraft,
  readHostState,
  restoreRouteState,
  restoreSettingsState,
  utf8ByteLength,
  writeHostState,
} = state;

const BASE_SETTINGS = {
  provider: "hunter",
  hunterApiBaseUrl: "https://hunter.qianxin.com",
  fofaApiBaseUrl: "https://fofa.info",
  hunterSkillPath: "",
  fofaSkillPath: "",
  hunterApiKeyConfigured: true,
  fofaApiKeyConfigured: true,
  tianyanApiKeyConfigured: false,
};

test("extractContextProjectId reads projectId from direct, project, and workspace binding shapes", () => {
  assert.equal(extractContextProjectId(null), undefined);
  assert.equal(extractContextProjectId({ kind: "route", route: { id: "asset-discovery" } }), undefined);
  assert.equal(extractContextProjectId({ projectId: "proj-direct" }), "proj-direct");
  assert.equal(extractContextProjectId({ project: { projectId: "proj-nested" } }), "proj-nested");
  assert.equal(extractContextProjectId({ project: { id: "proj-id" } }), "proj-id");
  assert.equal(
    extractContextProjectId({ workspace: { binding: { projectId: "proj-binding" } } }),
    "proj-binding",
  );
});

test("route state round-trips all fields including asset filters and collect modal draft", () => {
  const snapshot = createRouteStateSnapshot({
    projectId: "proj-1",
    tab: "assets",
    runFilter: "completed",
    query: "example.com",
    selectedRunId: "run-9",
    assetRunId: "run-9",
    assetFilters: {
      runId: "run-9",
      provider: "hunter",
      query: "api.example.com",
      importedOnly: true,
      page: 3,
      pageSize: 25,
    },
    collectDraft: {
      open: true,
      provider: "fofa",
      providerTouched: true,
      prompt: "*.example.com\nAcme Corp",
      name: "Q4 Discovery",
      workdir: "/workspace/assets",
    },
  });

  assert.equal(snapshot.version, RECYCLE_STATE_VERSION);
  assert.equal(snapshot.kind, "route");
  assert.ok(utf8ByteLength(JSON.stringify(snapshot)) < MAX_RECYCLE_STATE_BYTES);
  assert.equal(isCollectDraftDirty(snapshot.collectDraft), true);

  const restored = restoreRouteState(snapshot, "proj-1");
  assert.deepEqual(restored, snapshot);
});

test("route state marks dirty only when collect modal is open with non-empty user edits", () => {
  assert.equal(isCollectDraftDirty(undefined), false);
  assert.equal(isCollectDraftDirty({ open: false, prompt: "*.example.com", name: "", workdir: "" }), false);
  assert.equal(isCollectDraftDirty({ open: true, prompt: "   \n ", name: "", workdir: "" }), false);
  assert.equal(isCollectDraftDirty({ open: true, prompt: "*.example.com", name: "", workdir: "" }), true);
  assert.equal(isCollectDraftDirty({ open: true, prompt: "", name: "Scope A", workdir: "" }), true);
  assert.equal(isCollectDraftDirty({ open: true, prompt: "", name: "", workdir: "/tmp/work" }), true);
});

test("route state enforces < 16 KiB UTF-8 budget for oversized multi-byte drafts", () => {
  const hugePrompt = "资产范围-🚀-example.com\n".repeat(1200);
  const snapshot = createRouteStateSnapshot({
    projectId: "proj-budget",
    tab: "runs",
    runFilter: "all",
    query: "q".repeat(1000),
    selectedRunId: "run-1",
    assetFilters: { importedOnly: false, page: 1, pageSize: 50 },
    collectDraft: {
      open: true,
      provider: "hunter",
      providerTouched: true,
      prompt: hugePrompt,
      name: "大范围收集任务".repeat(200),
      workdir: "/very/long/path/".repeat(200),
    },
  });

  const serialized = JSON.stringify(snapshot);
  assert.ok(utf8ByteLength(serialized) < MAX_RECYCLE_STATE_BYTES);
  assert.doesNotThrow(() => JSON.parse(serialized));
  assert.equal(snapshot.collectDraft?.open, true);
  assert.ok((snapshot.collectDraft?.prompt.length ?? 0) > 0);
});

test("restoreRouteState rejects wrong-project, wrong-kind, wrong-version, and corrupt payloads safely", () => {
  const validProject = createRouteStateSnapshot({
    projectId: "proj-a",
    tab: "assets",
    runFilter: "failed",
    query: "foo",
    assetFilters: { importedOnly: false, page: 2, pageSize: 50 },
  });

  assert.equal(restoreRouteState(validProject, "proj-b"), undefined);
  assert.equal(restoreRouteState(validProject, undefined), undefined);
  assert.equal(restoreRouteState(createRouteStateSnapshot({
    tab: "assets",
    runFilter: "all",
    query: "",
    assetFilters: { importedOnly: false, page: 1, pageSize: 50 },
  }), "proj-a"), undefined);

  for (const corrupt of [
    null,
    undefined,
    "garbage",
    42,
    [],
    { version: 2, kind: "route" },
    { version: 1, kind: "settings", draftFields: { provider: "fofa" } },
    { version: 1, kind: "route", projectId: 123 },
  ]) {
    assert.equal(restoreRouteState(corrupt, undefined), undefined);
  }

  const sanitized = restoreRouteState({
    version: 1,
    kind: "route",
    tab: "invalid-tab",
    runFilter: "bogus",
    query: 999,
    assetFilters: { provider: "unknown", importedOnly: "yes", page: -5, pageSize: 999 },
  }, undefined);
  assert.ok(sanitized);
  assert.equal(sanitized.tab, "runs");
  assert.equal(sanitized.runFilter, "all");
  assert.equal(sanitized.query, "");
  assert.deepEqual(sanitized.assetFilters, { importedOnly: false, page: 1, pageSize: 50 });
});

test("settings state persists only allowlisted non-secret fields and never leaks credentials", () => {
  const dirtyDraft = {
    provider: "fofa",
    hunterApiBaseUrl: "https://hunter.custom.example",
    fofaApiBaseUrl: "https://fofa.custom.example",
    hunterSkillPath: "/skills/hunter",
    fofaSkillPath: "/skills/fofa",
    hunterApiKey: "SECRET-HUNTER-KEY",
    fofaApiKey: "SECRET-FOFA-KEY",
    tianyanApiKey: "SECRET-TIANYAN-KEY",
    credentials: { hunter: "SECRET-H", fofa: "SECRET-F", tianyan: "SECRET-T" },
  };

  assert.equal(isSettingsDraftDirty(BASE_SETTINGS, dirtyDraft), true);
  assert.equal(isSettingsDraftDirty(BASE_SETTINGS, mergeRestoredSettingsDraft(BASE_SETTINGS, undefined)), false);

  const snapshot = createSettingsStateSnapshot(dirtyDraft);
  const serialized = JSON.stringify(snapshot);
  assert.equal(snapshot.version, RECYCLE_STATE_VERSION);
  assert.equal(snapshot.kind, "settings");
  assert.deepEqual(Object.keys(snapshot.draftFields).sort(), [
    "fofaApiBaseUrl",
    "fofaSkillPath",
    "hunterApiBaseUrl",
    "hunterSkillPath",
    "provider",
  ]);
  assert.doesNotMatch(serialized, /SECRET-|ApiKey|credentials|password|token/i);

  const restored = restoreSettingsState({
    version: 1,
    kind: "settings",
    draftFields: {
      provider: "fofa",
      hunterApiBaseUrl: "https://hunter.restored.example",
      hunterApiKey: "MUST-BE-DROPPED",
      tianyanApiKey: "MUST-BE-DROPPED",
      password: "MUST-BE-DROPPED",
    },
  });
  assert.deepEqual(restored, {
    version: 1,
    kind: "settings",
    draftFields: {
      provider: "fofa",
      hunterApiBaseUrl: "https://hunter.restored.example",
    },
  });
  assert.deepEqual(mergeRestoredSettingsDraft(BASE_SETTINGS, restored.draftFields), {
    provider: "fofa",
    hunterApiBaseUrl: "https://hunter.restored.example",
    fofaApiBaseUrl: "https://fofa.info",
    hunterSkillPath: "",
    fofaSkillPath: "",
  });

  assert.equal(restoreSettingsState({ version: 1, kind: "route" }), undefined);
  assert.equal(restoreSettingsState({ version: 1, kind: "settings", draftFields: { hunterApiKey: "only-secret" } }), undefined);
});

test("host state helpers are backwards compatible when getState and setState are absent", () => {
  const legacyHost = {
    context: null,
    request: async () => ({}),
    onTheme: () => ({ dispose() {} }),
  };
  assert.equal(readHostState(legacyHost), undefined);
  assert.doesNotThrow(() => writeHostState(legacyHost, { version: 1 }, { dirty: true }));
});
