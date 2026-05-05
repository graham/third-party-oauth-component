import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { ConnectionsTab } from "./ConnectionsTab.js";
import { buildHashState, parseHashState, } from "./hashState.js";
import { HealthTab } from "./HealthTab.js";
import { ProvidersTab } from "./ProvidersTab.js";
const TABS = [
    { key: "providers", label: "Providers" },
    { key: "connections", label: "Connections" },
    { key: "health", label: "Health" },
];
export function OAuthAdminPanel({ api, className, siteUrl, usePerProviderCallbacks, apiTestConfigs, }) {
    const [hashState, setHashState] = useState(() => typeof window === "undefined" ? { tab: "providers" } : parseHashState(window.location.hash));
    useEffect(() => {
        if (typeof window === "undefined") {
            return;
        }
        const syncFromHash = () => {
            setHashState(parseHashState(window.location.hash));
        };
        syncFromHash();
        window.addEventListener("hashchange", syncFromHash);
        return () => window.removeEventListener("hashchange", syncFromHash);
    }, []);
    function updateHashState(next) {
        setHashState(next);
        if (typeof window === "undefined") {
            return;
        }
        const nextHash = buildHashState(next);
        if (window.location.hash === nextHash) {
            return;
        }
        window.location.hash = nextHash;
    }
    const activeTab = hashState.tab;
    function setActiveTab(tab) {
        if (tab === "providers") {
            updateHashState({ tab, view: "list" });
            return;
        }
        if (tab === "connections") {
            updateHashState({
                tab,
                filterProvider: hashState.filterProvider,
            });
            return;
        }
        updateHashState({ tab });
    }
    return (_jsxs("div", { className: className, style: {
            fontFamily: "var(--oauth-font, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif)",
            color: "var(--oauth-text, #111827)",
            maxWidth: "var(--oauth-max-width, 960px)",
        }, children: [_jsx("div", { style: {
                    display: "flex",
                    gap: "0",
                    borderBottom: "2px solid var(--oauth-border, #e5e7eb)",
                    marginBottom: "16px",
                }, children: TABS.map((tab) => (_jsx("button", { onClick: () => setActiveTab(tab.key), style: {
                        padding: "8px 16px",
                        border: "none",
                        borderBottom: activeTab === tab.key
                            ? "2px solid var(--oauth-tab-active-border, #2563eb)"
                            : "2px solid transparent",
                        marginBottom: "-2px",
                        background: "none",
                        fontSize: "14px",
                        fontWeight: activeTab === tab.key ? 600 : 400,
                        color: activeTab === tab.key
                            ? "var(--oauth-tab-active-text, #2563eb)"
                            : "var(--oauth-tab-text, #6b7280)",
                        cursor: "pointer",
                        fontFamily: "inherit",
                    }, children: tab.label }, tab.key))) }), activeTab === "providers" && (_jsx(ProvidersTab, { api: api, siteUrl: siteUrl, usePerProviderCallbacks: usePerProviderCallbacks, view: hashState.view ?? "list", selectedProvider: hashState.provider, onShowList: () => updateHashState({ tab: "providers", view: "list" }), onSelectProvider: (provider) => updateHashState({ tab: "providers", view: "detail", provider }) })), activeTab === "connections" && (_jsx(ConnectionsTab, { api: api, apiTestConfigs: apiTestConfigs, filterProvider: hashState.filterProvider, selectedConnection: hashState.connectionUserId && hashState.connectionProvider
                    ? {
                        userId: hashState.connectionUserId,
                        provider: hashState.connectionProvider,
                    }
                    : undefined, onFilterProviderChange: (provider) => updateHashState({
                    tab: "connections",
                    filterProvider: provider || undefined,
                }), onBackToList: () => updateHashState({
                    tab: "connections",
                    filterProvider: hashState.filterProvider,
                }), onSelectConnection: (connection) => updateHashState({
                    tab: "connections",
                    filterProvider: hashState.filterProvider,
                    connectionUserId: connection.userId,
                    connectionProvider: connection.provider,
                }) })), activeTab === "health" && _jsx(HealthTab, { api: api })] }));
}
//# sourceMappingURL=OAuthAdminPanel.js.map