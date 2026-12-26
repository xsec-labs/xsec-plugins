import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { AssetDiscoveryApi } from "./host";
import type {
  CollectorSettings,
  PluginHost,
  SettingsDraftFields,
  SettingsRecycleState,
  StateSerializerRegistrar,
} from "./types";
import {
  RECYCLE_STATE_VERSION,
  createSettingsStateSnapshot,
  isSettingsDraftDirty,
  mergeRestoredSettingsDraft,
  readHostState,
  restoreSettingsState,
  settingsDraftFrom,
  writeHostState,
} from "./recycle-state";
import { Badge, Button, ConfirmModal, Field, Input, Select } from "./ui";

type CredentialKind = "hunter" | "fofa" | "tianyan";
type Credentials = Record<CredentialKind, string>;
type SettingsDraft = SettingsDraftFields;

function normalizedDraft(draft: SettingsDraft): SettingsDraft {
  return {
    provider: draft.provider,
    hunterApiBaseUrl: draft.hunterApiBaseUrl.trim(),
    fofaApiBaseUrl: draft.fofaApiBaseUrl.trim(),
    hunterSkillPath: draft.hunterSkillPath.trim(),
    fofaSkillPath: draft.fofaSkillPath.trim(),
  };
}

function useSettingsReader(api: AssetDiscoveryApi, initialRestoredDraft?: Partial<SettingsDraft>) {
  const [settings, setSettings] = useState<CollectorSettings>();
  const [draft, setDraft] = useState<SettingsDraft>();
  const [isSettingsReady, setSettingsReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const requestGeneration = useRef(0);
  const pendingRestoredRef = useRef<Partial<SettingsDraft> | undefined>(initialRestoredDraft);
  const load = useCallback(async (replaceDraft = true) => {
    const generation = ++requestGeneration.current;
    let settingsReady = false;
    setLoading(true);
    setSettingsReady(false);
    try {
      const next = await api.settings();
      if (generation !== requestGeneration.current) return false;
      setSettings(next);
      const pendingRestored = replaceDraft ? pendingRestoredRef.current : undefined;
      if (replaceDraft) pendingRestoredRef.current = undefined;
      setDraft((current) => (
        pendingRestored
          ? mergeRestoredSettingsDraft(next, pendingRestored)
          : replaceDraft || !current ? settingsDraftFrom(next) : current
      ));
      setError(undefined);
      settingsReady = true;
    } catch (reason) {
      if (generation === requestGeneration.current) setError(`读取资产发现设置失败：${String(reason)}`);
    } finally {
      if (generation === requestGeneration.current) {
        setSettingsReady(settingsReady);
        setLoading(false);
      }
    }
    if (!settingsReady) return false;
    return true;
  }, [api]);
  useEffect(() => { void load(); }, [load]);
  const update = <K extends keyof SettingsDraft>(key: K, value: SettingsDraft[K]) => {
    setDraft((current) => current ? { ...current, [key]: value } : current);
  };
  return {
    settings, draft, isSettingsReady, loading, error, notice, pendingRestoredRef,
    load, update, setSettings, setDraft, setError, setNotice,
  };
}

function computeSettingsSnapshot(
  settings: CollectorSettings | undefined,
  draft: SettingsDraft | undefined,
  pendingRestored: Partial<SettingsDraft> | undefined,
): SettingsRecycleState | undefined {
  if (settings && draft) {
    return isSettingsDraftDirty(settings, draft) ? createSettingsStateSnapshot(draft) : undefined;
  }
  if (pendingRestored) {
    return { version: RECYCLE_STATE_VERSION, kind: "settings", draftFields: pendingRestored };
  }
  return undefined;
}

function useSettingsRecycleSync({ host, registerSerializer, settings, draft, pendingRestoredRef, hadRawState }: {
  host: PluginHost;
  registerSerializer?: StateSerializerRegistrar;
  settings?: CollectorSettings;
  draft?: SettingsDraft;
  pendingRestoredRef: { current: Partial<SettingsDraft> | undefined };
  hadRawState: boolean;
}) {
  const snapshot = computeSettingsSnapshot(settings, draft, pendingRestoredRef.current);
  const snapshotRef = useRef<SettingsRecycleState | undefined>(snapshot);
  snapshotRef.current = snapshot;
  const lastSentRef = useRef<string | undefined>(hadRawState ? "__initial__" : undefined);
  useLayoutEffect(() => {
    if (!registerSerializer) return;
    return registerSerializer(() => snapshotRef.current);
  }, [registerSerializer]);
  useEffect(() => {
    if (!settings || !draft) return;
    if (snapshot) {
      const serialized = JSON.stringify(snapshot);
      if (lastSentRef.current === serialized) return;
      lastSentRef.current = serialized;
      writeHostState(host, snapshot, { dirty: true });
      return;
    }
    if (lastSentRef.current !== undefined) {
      lastSentRef.current = undefined;
      writeHostState(host, undefined, { dirty: false });
    }
  }, [draft, host, settings, snapshot]);
  return useCallback(() => {
    snapshotRef.current = undefined;
    lastSentRef.current = undefined;
    writeHostState(host, undefined, { dirty: false });
  }, [host]);
}

function useSettingsSave({ api, draft, settingsReady, setSettings, setDraft, setError, setNotice, onSaved }: {
  api: AssetDiscoveryApi;
  draft?: SettingsDraft;
  settingsReady: boolean;
  setSettings: (value: CollectorSettings) => void;
  setDraft: (value: SettingsDraft) => void;
  setError: (value: string | undefined) => void;
  setNotice: (value: string | undefined) => void;
  onSaved: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!settingsReady || !draft) return;
    setSaving(true);
    setError(undefined);
    setNotice(undefined);
    try {
      const next = await api.saveSettings(normalizedDraft(draft));
      setSettings(next);
      setDraft(settingsDraftFrom(next));
      onSaved();
      setNotice("设置已保存；新的收集任务将使用这些默认值。");
    } catch (reason) {
      setError(`保存资产发现设置失败：${String(reason)}`);
    } finally {
      setSaving(false);
    }
  };
  return { saving, save };
}

function useCredentials({ api, refresh, settingsReady, setError, setNotice }: {
  api: AssetDiscoveryApi;
  refresh: () => Promise<void>;
  settingsReady: boolean;
  setError: (value: string | undefined) => void;
  setNotice: (value: string | undefined) => void;
}) {
  const [credentials, setCredentials] = useState<Credentials>({ hunter: "", fofa: "", tianyan: "" });
  const [saving, setSaving] = useState(false);
  const [clearKind, setClearKind] = useState<CredentialKind>();
  const setCredential = (kind: CredentialKind, value: string) => setCredentials((current) => ({ ...current, [kind]: value }));
  const save = async (kind: CredentialKind) => {
    if (!settingsReady) return;
    const value = credentials[kind].trim();
    if (!value) return setError("请输入要保存的密钥。");
    setSaving(true);
    setError(undefined);
    setNotice(undefined);
    try {
      await api.saveCredential(kind, value);
      setCredentials((current) => ({ ...current, [kind]: "" }));
      await refresh();
      setNotice("密钥已保存到系统密钥库。");
    } catch (reason) {
      setError(`保存密钥失败：${String(reason)}`);
    } finally {
      setSaving(false);
    }
  };
  const clear = async () => {
    if (!settingsReady || !clearKind) return;
    setSaving(true);
    setError(undefined);
    setNotice(undefined);
    try {
      await api.clearCredential(clearKind);
      setClearKind(undefined);
      await refresh();
      setNotice("密钥已清除。");
    } catch (reason) {
      setError(`清除密钥失败：${String(reason)}`);
    } finally {
      setSaving(false);
    }
  };
  return { credentials, saving, clearKind, setCredential, save, clear, setClearKind };
}

function SettingsFields({ draft, disabled, onUpdate }: {
  draft: SettingsDraft;
  disabled: boolean;
  onUpdate: <K extends keyof SettingsDraft>(key: K, value: SettingsDraft[K]) => void;
}) {
  return <>
    <Field label="默认收集数据源">{props => <Select {...props} value={draft.provider} disabled={disabled} options={[{ value: "hunter", label: "鹰图 Hunter" }, { value: "fofa", label: "FOFA + 天眼查" }]} onChange={value => { if (value !== "hunter" && value !== "fofa") throw new Error("Invalid collector provider"); onUpdate("provider", value); }} />}</Field>
    <Field label="鹰图 API Host">{props => <Input {...props} value={draft.hunterApiBaseUrl} disabled={disabled} onChange={(event) => onUpdate("hunterApiBaseUrl", event.currentTarget.value)} />}</Field>
    <Field label="FOFA API Host">{props => <Input {...props} value={draft.fofaApiBaseUrl} disabled={disabled} onChange={(event) => onUpdate("fofaApiBaseUrl", event.currentTarget.value)} />}</Field>
    <Field label="鹰图 Skill 路径（可选）">{props => <Input {...props} value={draft.hunterSkillPath} disabled={disabled} onChange={(event) => onUpdate("hunterSkillPath", event.currentTarget.value)} />}</Field>
    <Field label="FOFA Skill 路径（可选）">{props => <Input {...props} value={draft.fofaSkillPath} disabled={disabled} onChange={(event) => onUpdate("fofaSkillPath", event.currentTarget.value)} />}</Field>
  </>;
}

function Credential({ name, kind, value, isConfigured, disabled, onChange, onSave, onClear }: {
  name: string;
  kind: CredentialKind;
  value: string;
  isConfigured: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
  onSave: (kind: CredentialKind) => void;
  onClear: (kind: CredentialKind) => void;
}) {
  return <Field label={<span className="ad-credential-label">{name}<Badge tone={isConfigured ? "success" : "neutral"}>{isConfigured ? "已配置" : "未配置"}</Badge></span>}>{props => <div className="ad-credential"><Input {...props} type="password" autoComplete="new-password" value={value} disabled={disabled} onChange={(event) => onChange(event.currentTarget.value)} /><Button className="compact" aria-label={`保存${name}`} disabled={disabled} onClick={() => onSave(kind)}>保存</Button><Button className="compact danger" aria-label={`清除${name}`} disabled={disabled} onClick={() => onClear(kind)}>清除</Button></div>}</Field>;
}

function CredentialFields({ settings, credentials, disabled, onChange, onSave, onClear }: {
  settings: CollectorSettings;
  credentials: Credentials;
  disabled: boolean;
  onChange: (kind: CredentialKind, value: string) => void;
  onSave: (kind: CredentialKind) => void;
  onClear: (kind: CredentialKind) => void;
}) {
  return <>
    <Credential name="Hunter API 密钥" kind="hunter" value={credentials.hunter} isConfigured={settings.hunterApiKeyConfigured} disabled={disabled} onChange={(value) => onChange("hunter", value)} onSave={onSave} onClear={onClear} />
    <Credential name="FOFA API 密钥" kind="fofa" value={credentials.fofa} isConfigured={settings.fofaApiKeyConfigured} disabled={disabled} onChange={(value) => onChange("fofa", value)} onSave={onSave} onClear={onClear} />
    <Credential name="天眼查 API 密钥" kind="tianyan" value={credentials.tianyan} isConfigured={settings.tianyanApiKeyConfigured} disabled={disabled} onChange={(value) => onChange("tianyan", value)} onSave={onSave} onClear={onClear} />
  </>;
}

export function SettingsPage({ api, host, registerSerializer }: {
  api: AssetDiscoveryApi;
  host: PluginHost;
  registerSerializer?: StateSerializerRegistrar;
}) {
  const initialRef = useRef<{ restored?: SettingsRecycleState; hadRawState: boolean }>();
  if (!initialRef.current) {
    const raw = readHostState(host);
    initialRef.current = { restored: restoreSettingsState(raw), hadRawState: raw !== undefined };
  }
  const reader = useSettingsReader(api, initialRef.current.restored?.draftFields);
  const clearPersistedState = useSettingsRecycleSync({
    host,
    registerSerializer,
    settings: reader.settings,
    draft: reader.draft,
    pendingRestoredRef: reader.pendingRestoredRef,
    hadRawState: initialRef.current.hadRawState,
  });
  const settingsSave = useSettingsSave({ api, draft: reader.draft, settingsReady: reader.isSettingsReady, setSettings: reader.setSettings, setDraft: reader.setDraft, setError: reader.setError, setNotice: reader.setNotice, onSaved: clearPersistedState });
  const credentials = useCredentials({ api, refresh: async () => { await reader.load(false); }, settingsReady: reader.isSettingsReady, setError: reader.setError, setNotice: reader.setNotice });
  const saving = settingsSave.saving || credentials.saving;
  const settingsDisabled = saving || !reader.isSettingsReady;
  if (reader.loading && !reader.settings) return <div className="ad-app ad-settings"><p className="ad-muted" role="status">正在读取资产发现设置…</p></div>;
  if (reader.error && !reader.settings) return <div className="ad-app ad-settings"><div className="ad-error" role="alert"><p>{reader.error}</p><Button size="sm" disabled={reader.loading} onClick={() => void reader.load()}>重新读取</Button></div></div>;
  if (!reader.settings || !reader.draft) throw new Error("资产发现设置状态不完整");
  return <main className="ad-app ad-settings">
    <h1 className="ad-title">资产发现</h1>
    <div className="ad-settings-groups">
      <section className="ad-group" aria-labelledby="ad-settings-source"><h2 id="ad-settings-source">数据源</h2>
        <SettingsFields draft={reader.draft} disabled={settingsDisabled} onUpdate={reader.update} />
        <dl className="ad-resolved"><dt>Hunter Skill</dt><dd>{reader.settings.resolvedHunterSkillPath || "—"}</dd><dt>FOFA Skill</dt><dd>{reader.settings.resolvedFofaSkillPath || "—"}</dd></dl>
        <div className="ad-form-actions"><Button className="primary" loading={settingsSave.saving} disabled={saving || !reader.isSettingsReady} onClick={() => void settingsSave.save()}>保存设置</Button><Button disabled={saving || reader.loading} onClick={() => void reader.load()}>重新读取设置</Button></div>
      </section>
      <section className="ad-group" aria-labelledby="ad-settings-keys"><h2 id="ad-settings-keys">API 密钥</h2>
        <CredentialFields settings={reader.settings} credentials={credentials.credentials} disabled={settingsDisabled} onChange={credentials.setCredential} onSave={(kind) => void credentials.save(kind)} onClear={credentials.setClearKind} />
      </section>
      {reader.error ? <p className="ad-field-error" role="alert">{reader.error}</p> : null}{reader.notice ? <p className="ad-toast" role="status">{reader.notice}</p> : null}
    </div>
    {credentials.clearKind ? <ConfirmModal title="清除 API 密钥" detail="清除后新的收集任务将不能使用该密钥。" confirmLabel="清除" danger busy={saving} onClose={() => credentials.setClearKind(undefined)} onConfirm={() => void credentials.clear()} /> : null}
  </main>;
}
