import type {
  AssetFilters,
  CollectDraftState,
  CollectionStatusFilter,
  CollectorProvider,
  CollectorSettings,
  DashboardTab,
  PluginHost,
  PluginStateOptions,
  RouteRecycleState,
  SettingsDraftFields,
  SettingsRecycleState,
} from "./types";

export const RECYCLE_STATE_VERSION = 1 as const;
export const MAX_RECYCLE_STATE_BYTES = 16 * 1024;
export const DEFAULT_ASSET_PAGE = 1;
export const DEFAULT_ASSET_PAGE_SIZE = 50;
export const INITIAL_ASSET_FILTERS: AssetFilters = {
  importedOnly: false,
  page: DEFAULT_ASSET_PAGE,
  pageSize: DEFAULT_ASSET_PAGE_SIZE,
};
export const EMPTY_COLLECT_DRAFT: CollectDraftState = {
  open: false,
  prompt: "",
  name: "",
  workdir: "",
  providerTouched: false,
};
const SETTINGS_STRING_KEYS = [
  "hunterApiBaseUrl",
  "fofaApiBaseUrl",
  "hunterSkillPath",
  "fofaSkillPath",
] as const;
export const SETTINGS_DRAFT_KEYS = ["provider", ...SETTINGS_STRING_KEYS] as const;

const VALID_TABS = new Set<DashboardTab>(["runs", "assets"]);
const VALID_RUN_FILTERS = new Set<CollectionStatusFilter>(["all", "running", "completed", "failed", "cancelled"]);
const VALID_PROVIDERS = new Set<CollectorProvider>(["hunter", "fofa"]);
const VALID_ASSET_PAGE_SIZES = new Set<number>([25, 50, 100]);
const MAX_ID_BYTES = 256;
const MAX_QUERY_BYTES = 512;
const MAX_SHORT_TEXT_BYTES = 1024;
const MAX_PROMPT_BYTES = 12 * 1024;
const BUDGET_MIN_SHRINK_BYTES = 64;
const BUDGET_SHRINK_DIVISOR = 4;
const UTF8_ENCODER = new TextEncoder();

export type RouteSnapshotInput = {
  projectId?: string;
  tab: DashboardTab;
  runFilter: CollectionStatusFilter;
  query: string;
  selectedRunId?: string;
  assetRunId?: string;
  assetFilters: AssetFilters;
  collectDraft?: CollectDraftState;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function utf8ByteLength(text: string): number {
  return UTF8_ENCODER.encode(text).length;
}

function truncateUtf8(text: string, maxBytes: number): string {
  if (maxBytes <= 0 || !text) return "";
  if (utf8ByteLength(text) <= maxBytes) return text;
  let result = "";
  let bytes = 0;
  for (const char of text) {
    const charBytes = utf8ByteLength(char);
    if (bytes + charBytes > maxBytes) break;
    result += char;
    bytes += charBytes;
  }
  return result;
}

function sanitizeOptionalId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed ? truncateUtf8(trimmed, MAX_ID_BYTES) : undefined;
}

function sanitizeBoundedString(value: unknown, maxBytes: number): string {
  return typeof value === "string" ? truncateUtf8(value, maxBytes) : "";
}

function sanitizeProvider(value: unknown): CollectorProvider | undefined {
  return typeof value === "string" && VALID_PROVIDERS.has(value as CollectorProvider)
    ? (value as CollectorProvider)
    : undefined;
}

export function extractContextProjectId(context: Record<string, unknown> | null | undefined): string | undefined {
  if (!isRecord(context)) return undefined;
  const direct = sanitizeOptionalId(context.projectId);
  if (direct) return direct;
  if (isRecord(context.project)) {
    const nested = sanitizeOptionalId(context.project.projectId) ?? sanitizeOptionalId(context.project.id);
    if (nested) return nested;
  }
  if (isRecord(context.workspace) && isRecord(context.workspace.binding)) {
    return sanitizeOptionalId(context.workspace.binding.projectId);
  }
  return undefined;
}

export function readHostState(host: PluginHost): unknown {
  return typeof host.getState === "function" ? host.getState() : undefined;
}

export function writeHostState(host: PluginHost, value: unknown, options?: PluginStateOptions): void {
  if (typeof host.setState === "function") host.setState(value, options);
}

export function isCollectDraftDirty(draft: CollectDraftState | undefined): boolean {
  if (!draft?.open) return false;
  return Boolean(draft.prompt.trim() || draft.name.trim() || draft.workdir.trim());
}

function sanitizeAssetFilters(raw: unknown, fallbackRunId?: string): AssetFilters {
  if (!isRecord(raw)) return { ...INITIAL_ASSET_FILTERS, runId: fallbackRunId };
  const runId = fallbackRunId ?? sanitizeOptionalId(raw.runId);
  const provider = sanitizeProvider(raw.provider);
  const query = sanitizeBoundedString(raw.query, MAX_QUERY_BYTES).trim() || undefined;
  const importedOnly = typeof raw.importedOnly === "boolean" ? raw.importedOnly : false;
  const page = typeof raw.page === "number" && Number.isSafeInteger(raw.page) && raw.page >= DEFAULT_ASSET_PAGE
    ? raw.page
    : DEFAULT_ASSET_PAGE;
  const pageSize = typeof raw.pageSize === "number" && VALID_ASSET_PAGE_SIZES.has(raw.pageSize)
    ? raw.pageSize
    : DEFAULT_ASSET_PAGE_SIZE;
  return { ...(runId ? { runId } : {}), ...(provider ? { provider } : {}), ...(query ? { query } : {}), importedOnly, page, pageSize };
}

function sanitizeCollectDraft(raw: unknown): CollectDraftState | undefined {
  if (!isRecord(raw) || raw.open !== true) return undefined;
  const provider = sanitizeProvider(raw.provider);
  const providerTouched = typeof raw.providerTouched === "boolean" ? raw.providerTouched : Boolean(provider);
  return {
    open: true,
    ...(provider ? { provider } : {}),
    providerTouched,
    prompt: sanitizeBoundedString(raw.prompt, MAX_PROMPT_BYTES),
    name: sanitizeBoundedString(raw.name, MAX_SHORT_TEXT_BYTES),
    workdir: sanitizeBoundedString(raw.workdir, MAX_SHORT_TEXT_BYTES),
  };
}

function fitRouteSnapshotBudget(snapshot: RouteRecycleState): RouteRecycleState {
  if (utf8ByteLength(JSON.stringify(snapshot)) < MAX_RECYCLE_STATE_BYTES) return snapshot;
  if (!snapshot.collectDraft) return { ...snapshot, query: "" };
  const withoutPrompt: RouteRecycleState = { ...snapshot, collectDraft: { ...snapshot.collectDraft, prompt: "" } };
  const remaining = MAX_RECYCLE_STATE_BYTES - 1 - utf8ByteLength(JSON.stringify(withoutPrompt));
  if (remaining <= 0) return { ...snapshot, collectDraft: undefined };
  let budget = remaining;
  while (budget >= 0) {
    const candidate: RouteRecycleState = {
      ...snapshot,
      collectDraft: { ...snapshot.collectDraft, prompt: truncateUtf8(snapshot.collectDraft.prompt, budget) },
    };
    if (utf8ByteLength(JSON.stringify(candidate)) < MAX_RECYCLE_STATE_BYTES) return candidate;
    budget -= Math.max(BUDGET_MIN_SHRINK_BYTES, Math.ceil(budget / BUDGET_SHRINK_DIVISOR));
  }
  return withoutPrompt;
}

export function createRouteStateSnapshot(input: RouteSnapshotInput): RouteRecycleState {
  const projectId = sanitizeOptionalId(input.projectId);
  const tab = VALID_TABS.has(input.tab) ? input.tab : "runs";
  const runFilter = VALID_RUN_FILTERS.has(input.runFilter) ? input.runFilter : "all";
  const query = sanitizeBoundedString(input.query, MAX_QUERY_BYTES);
  const selectedRunId = sanitizeOptionalId(input.selectedRunId);
  const assetRunId = sanitizeOptionalId(input.assetRunId ?? input.assetFilters.runId);
  const assetFilters = sanitizeAssetFilters(input.assetFilters, assetRunId);
  const collectDraft = sanitizeCollectDraft(input.collectDraft);
  return fitRouteSnapshotBudget({
    version: RECYCLE_STATE_VERSION,
    kind: "route",
    ...(projectId ? { projectId } : {}),
    tab,
    runFilter,
    query,
    ...(selectedRunId ? { selectedRunId } : {}),
    ...(assetRunId ? { assetRunId } : {}),
    assetFilters,
    ...(collectDraft ? { collectDraft } : {}),
  });
}

export function restoreRouteState(raw: unknown, expectedProjectId?: string): RouteRecycleState | undefined {
  if (!isRecord(raw) || raw.version !== RECYCLE_STATE_VERSION || raw.kind !== "route") return undefined;
  if (raw.projectId !== undefined && raw.projectId !== null && typeof raw.projectId !== "string") return undefined;
  const restoredProjectId = sanitizeOptionalId(raw.projectId);
  if ((restoredProjectId ?? null) !== (sanitizeOptionalId(expectedProjectId) ?? null)) return undefined;
  const tab = typeof raw.tab === "string" && VALID_TABS.has(raw.tab as DashboardTab) ? (raw.tab as DashboardTab) : "runs";
  const runFilter = typeof raw.runFilter === "string" && VALID_RUN_FILTERS.has(raw.runFilter as CollectionStatusFilter)
    ? (raw.runFilter as CollectionStatusFilter)
    : "all";
  const assetRunId = sanitizeOptionalId(raw.assetRunId)
    ?? (isRecord(raw.assetFilters) ? sanitizeOptionalId(raw.assetFilters.runId) : undefined);
  return createRouteStateSnapshot({
    projectId: restoredProjectId,
    tab,
    runFilter,
    query: sanitizeBoundedString(raw.query, MAX_QUERY_BYTES),
    selectedRunId: sanitizeOptionalId(raw.selectedRunId),
    assetRunId,
    assetFilters: sanitizeAssetFilters(raw.assetFilters, assetRunId),
    collectDraft: sanitizeCollectDraft(raw.collectDraft),
  });
}

export function settingsDraftFrom(settings: CollectorSettings): SettingsDraftFields {
  return {
    provider: settings.provider === "fofa" ? "fofa" : "hunter",
    hunterApiBaseUrl: settings.hunterApiBaseUrl ?? "",
    fofaApiBaseUrl: settings.fofaApiBaseUrl ?? "",
    hunterSkillPath: settings.hunterSkillPath ?? "",
    fofaSkillPath: settings.fofaSkillPath ?? "",
  };
}

export function pickSettingsDraftFields(draft: SettingsDraftFields): SettingsDraftFields {
  return {
    provider: draft.provider === "fofa" ? "fofa" : "hunter",
    hunterApiBaseUrl: sanitizeBoundedString(draft.hunterApiBaseUrl, MAX_SHORT_TEXT_BYTES),
    fofaApiBaseUrl: sanitizeBoundedString(draft.fofaApiBaseUrl, MAX_SHORT_TEXT_BYTES),
    hunterSkillPath: sanitizeBoundedString(draft.hunterSkillPath, MAX_SHORT_TEXT_BYTES),
    fofaSkillPath: sanitizeBoundedString(draft.fofaSkillPath, MAX_SHORT_TEXT_BYTES),
  };
}

export function isSettingsDraftDirty(settings: CollectorSettings, draft: SettingsDraftFields): boolean {
  const baseline = settingsDraftFrom(settings);
  return SETTINGS_DRAFT_KEYS.some((key) => draft[key] !== baseline[key]);
}

export function mergeRestoredSettingsDraft(
  settings: CollectorSettings,
  restored?: Partial<SettingsDraftFields>,
): SettingsDraftFields {
  const baseline = settingsDraftFrom(settings);
  return restored ? { ...baseline, ...restored } : baseline;
}

function sanitizePartialSettingsDraft(raw: unknown): Partial<SettingsDraftFields> | undefined {
  if (!isRecord(raw)) return undefined;
  const draftFields: Partial<SettingsDraftFields> = {};
  const provider = sanitizeProvider(raw.provider);
  if (provider) draftFields.provider = provider;
  for (const key of SETTINGS_STRING_KEYS) {
    if (typeof raw[key] === "string") draftFields[key] = truncateUtf8(raw[key], MAX_SHORT_TEXT_BYTES);
  }
  return Object.keys(draftFields).length > 0 ? draftFields : undefined;
}

export function createSettingsStateSnapshot(draft: SettingsDraftFields): SettingsRecycleState {
  return {
    version: RECYCLE_STATE_VERSION,
    kind: "settings",
    draftFields: pickSettingsDraftFields(draft),
  };
}

export function restoreSettingsState(raw: unknown): SettingsRecycleState | undefined {
  if (!isRecord(raw) || raw.version !== RECYCLE_STATE_VERSION || raw.kind !== "settings") return undefined;
  const draftFields = sanitizePartialSettingsDraft(raw.draftFields);
  if (!draftFields) return undefined;
  const snapshot: SettingsRecycleState = { version: RECYCLE_STATE_VERSION, kind: "settings", draftFields };
  return utf8ByteLength(JSON.stringify(snapshot)) < MAX_RECYCLE_STATE_BYTES ? snapshot : undefined;
}
