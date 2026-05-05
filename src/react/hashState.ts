export type OAuthAdminTab = "providers" | "connections" | "health";
export type ProvidersView = "list" | "form" | "detail";

export interface OAuthAdminHashState {
  tab: OAuthAdminTab;
  view?: ProvidersView;
  provider?: string;
  filterProvider?: string;
  connectionUserId?: string;
  connectionProvider?: string;
}

const VALID_TABS: OAuthAdminTab[] = ["providers", "connections", "health"];
const VALID_VIEWS: ProvidersView[] = ["list", "form", "detail"];

function readNonEmpty(params: URLSearchParams, key: string): string | undefined {
  const value = params.get(key)?.trim();
  return value ? value : undefined;
}

export function parseHashState(hash: string): OAuthAdminHashState {
  const params = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);

  const tabValue = readNonEmpty(params, "tab");
  const viewValue = readNonEmpty(params, "view");

  return {
    tab: VALID_TABS.includes(tabValue as OAuthAdminTab) ? (tabValue as OAuthAdminTab) : "providers",
    view: VALID_VIEWS.includes(viewValue as ProvidersView)
      ? (viewValue as ProvidersView)
      : undefined,
    provider: readNonEmpty(params, "provider"),
    filterProvider: readNonEmpty(params, "filterProvider"),
    connectionUserId: readNonEmpty(params, "connectionUserId"),
    connectionProvider: readNonEmpty(params, "connectionProvider"),
  };
}

export function buildHashState(state: OAuthAdminHashState): string {
  const params = new URLSearchParams();
  params.set("tab", state.tab);

  if (state.view) params.set("view", state.view);
  if (state.provider) params.set("provider", state.provider);
  if (state.filterProvider) params.set("filterProvider", state.filterProvider);
  if (state.connectionUserId) params.set("connectionUserId", state.connectionUserId);
  if (state.connectionProvider) params.set("connectionProvider", state.connectionProvider);

  const hash = params.toString();
  return hash ? `#${hash}` : "";
}
