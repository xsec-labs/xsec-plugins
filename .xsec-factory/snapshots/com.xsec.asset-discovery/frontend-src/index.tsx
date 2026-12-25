import { render } from "preact";
import { AssetDiscoveryApp } from "./app";
import { createAssetDiscoveryApi } from "./host";
import { SettingsPage } from "./settings";
import type { PluginHost, StateSerializer, StateSerializerRegistrar } from "./types";
import { styles } from "./styles";
import { PluginTheme } from "./theme";

function page(host: PluginHost, registerSerializer: StateSerializerRegistrar) {
  const api = createAssetDiscoveryApi(host);
  if (host.context?.kind === "settings-page") {
    return <SettingsPage api={api} host={host} registerSerializer={registerSerializer} />;
  }
  return <AssetDiscoveryApp api={api} host={host} registerSerializer={registerSerializer} />;
}

function pageKind(host: PluginHost): string {
  return typeof host.context?.kind === "string" ? host.context.kind : "asset-discovery";
}

export function activate(host: PluginHost) {
  let element: HTMLElement | undefined;
  let revision = 0;
  let currentSerializer: StateSerializer | undefined;
  const registerSerializer: StateSerializerRegistrar = (serializer) => {
    currentSerializer = serializer;
    return () => {
      if (currentSerializer === serializer) currentSerializer = undefined;
    };
  };
  console.debug("asset-discovery.frontend.activate", { page: pageKind(host) });
  const renderPage = () => {
    if (!element) return;
    render(<><style>{styles}</style><PluginTheme host={host}><div key={revision}>{page(host, registerSerializer)}</div></PluginTheme></>, element);
  };
  return {
    mount(target: HTMLElement) {
      if (element) render(null, element);
      element = target;
      console.info("asset-discovery.frontend.mount", { page: pageKind(host) });
      renderPage();
    },
    update() {
      revision += 1;
      console.debug("asset-discovery.frontend.update", { page: pageKind(host), revision });
      renderPage();
    },
    serializeState() {
      return currentSerializer ? currentSerializer() : undefined;
    },
    dispose() {
      console.debug("asset-discovery.frontend.dispose", { page: pageKind(host) });
      currentSerializer = undefined;
      if (element) render(null, element);
      element = undefined;
    },
  };
}
