import type {
  AssetFilters,
  AssetPage,
  CollectionRun,
  CollectorProvider,
  CollectorSettings,
  ExecutionDefaults,
  ExecutionLine,
  ExecutionLogPage,
  ExecutionSnapshot,
  PluginHost,
  Project,
} from "./types";

const ASSET_PAGE_LIMIT = 100;

type StartInput = {
  prompt: string;
  name?: string;
  provider: CollectorProvider;
  workdir?: string;
};

type StartResult = {
  collection_run_id: string;
  run_id?: string;
  process: { id: string };
};

type CredentialKind = "hunter" | "fofa" | "tianyan";

function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === "object" && Array.isArray((value as { items?: unknown }).items)) {
    return (value as { items: T[] }).items;
  }
  throw new Error("Host RPC 返回了无效列表数据");
}

function asRecord<T>(value: unknown): T {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Host RPC 返回了无效对象数据");
  return value as T;
}

function asExecutionLine(value: unknown, index: number, cursor?: string): ExecutionLine {
  if (typeof value === "string") {
    const line = { timestamp: 0, direction: "process" as const, text: value, legacy: true };
    return cursor ? { ...line, identity: `legacy-page-${cursor}-${index}` } : line;
  }
  const line = asRecord<Record<string, unknown>>(value);
  if (typeof line.timestamp !== "number" || !Number.isFinite(line.timestamp) || typeof line.text !== "string") throw new Error("Host RPC 返回了无效日志行");
  if (line.direction !== "client_to_agent" && line.direction !== "agent_to_client" && line.direction !== "process") throw new Error("Host RPC 返回了无效日志方向");
  return { timestamp: line.timestamp, direction: line.direction, text: line.text };
}

function asExecutionLogPage(value: unknown, cursor?: string): ExecutionLogPage {
  const page = asRecord<Record<string, unknown>>(value);
  if (!Array.isArray(page.lines) || (page.next_cursor !== null && typeof page.next_cursor !== "string")) throw new Error("Host RPC 返回了无效日志页");
  if (page.truncated !== undefined && typeof page.truncated !== "boolean") throw new Error("Host RPC 返回了无效日志截断状态");
  return { lines: page.lines.map((line, index) => asExecutionLine(line, index, cursor)), next_cursor: page.next_cursor, truncated: page.truncated };
}

function createRunApi(host: PluginHost) {
  return {
    async defaults(): Promise<ExecutionDefaults> {
      return asRecord<ExecutionDefaults>(await host.request("host.workspace.session.get", {}));
    },
    async runs(): Promise<CollectionRun[]> {
      return asArray<CollectionRun>(await host.request("xsec.asset-discovery.runs.list", {}));
    },
    async start(input: StartInput): Promise<StartResult> {
      return asRecord<StartResult>(await host.request("xsec.asset-discovery.runs.start", input));
    },
    async stop(runId: string) {
      return host.request("xsec.asset-discovery.runs.stop", { runId });
    },
    async deleteRun(runId: string) {
      return host.request("xsec.asset-discovery.runs.delete", { runId });
    },
    async execution(runId: string): Promise<ExecutionSnapshot> {
      return asRecord<ExecutionSnapshot>(await host.request("xsec.asset-discovery.runs.execution.get", { runId }));
    },
    async logs(runId: string, cursor?: string): Promise<ExecutionLogPage> {
      return asExecutionLogPage(await host.request("host.subagents.get", {
        subagentId: runId,
        cursor,
        limit: 50,
      }), cursor);
    },
  };
}

function createAssetApi(host: PluginHost) {
  return {
    async assets(filters: AssetFilters): Promise<AssetPage> {
      const offset = (filters.page - 1) * filters.pageSize;
      return asRecord<AssetPage>(await host.request("host.project.assets.list", {
        filter: {
          runId: filters.runId,
          provider: filters.provider,
          query: filters.query,
          importedOnly: filters.importedOnly,
          offset,
          limit: Math.min(filters.pageSize, ASSET_PAGE_LIMIT),
        },
      }));
    },
    async projects(): Promise<Project[]> {
      return asArray<Project>(await host.request("host.project.list", {}));
    },
    async importAssets(ids: string[], projectId: string) {
      return asRecord<{ created: number; skipped: number; failed: number }>(
        await host.request("host.project.assets.import", {
          projectId,
          source: "asset-discovery",
          assets: ids.map((id) => ({ id })),
        }),
      );
    },
    async deleteAssets(ids: string[]) {
      return asRecord<{ deleted: number }>(await host.request("host.project.assets.delete", { ids }));
    },
  };
}

function createSettingsApi(host: PluginHost) {
  return {
    async settings(): Promise<CollectorSettings> {
      const res = asRecord<{ value?: unknown } & CollectorSettings>(await host.request("host.config.get", { key: "settings" }));
      return res.value && typeof res.value === "object" && !Array.isArray(res.value)
        ? (res.value as CollectorSettings)
        : res;
    },
    async saveSettings(input: Omit<CollectorSettings, "hunterApiKeyConfigured" | "fofaApiKeyConfigured" | "tianyanApiKeyConfigured">) {
      const res = asRecord<{ value?: unknown } & CollectorSettings>(await host.request("host.config.set", { key: "settings", value: input }));
      return res.value && typeof res.value === "object" && !Array.isArray(res.value)
        ? (res.value as CollectorSettings)
        : res;
    },
    async saveCredential(kind: CredentialKind, value: string) {
      return host.request("host.secrets.set", { slot: `${kind}-api-key`, value });
    },
    async clearCredential(kind: CredentialKind) {
      return host.request("host.secrets.delete", { slot: `${kind}-api-key` });
    },
    async openSettings() {
      return host.request("host.workspace.tool.open", { toolId: "asset-discovery" });
    },
  };
}

export function createAssetDiscoveryApi(host: PluginHost) {
  return {
    ...createRunApi(host),
    ...createAssetApi(host),
    ...createSettingsApi(host),
  };
}

export type AssetDiscoveryApi = ReturnType<typeof createAssetDiscoveryApi>;
