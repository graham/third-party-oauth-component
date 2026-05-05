import React, { useEffect, useState } from "react";

import type { ProviderApiTestConfigs } from "./apiTestConfig.js";
import { ConnectionsTab } from "./ConnectionsTab.js";
import {
  buildHashState,
  parseHashState,
  type OAuthAdminHashState,
  type OAuthAdminTab,
} from "./hashState.js";
import { HealthTab } from "./HealthTab.js";
import { ProvidersTab } from "./ProvidersTab.js";
import type { OAuthAdminApi } from "./types.js";

interface OAuthAdminPanelProps {
  api: OAuthAdminApi;
  className?: string;
  siteUrl?: string;
  usePerProviderCallbacks?: boolean;
  apiTestConfigs?: ProviderApiTestConfigs;
}

const TABS: { key: OAuthAdminTab; label: string }[] = [
  { key: "providers", label: "Providers" },
  { key: "connections", label: "Connections" },
  { key: "health", label: "Health" },
];

export function OAuthAdminPanel({
  api,
  className,
  siteUrl,
  usePerProviderCallbacks,
  apiTestConfigs,
}: OAuthAdminPanelProps) {
  const [hashState, setHashState] = useState<OAuthAdminHashState>(() =>
    typeof window === "undefined" ? { tab: "providers" } : parseHashState(window.location.hash),
  );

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

  function updateHashState(next: OAuthAdminHashState) {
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

  function setActiveTab(tab: OAuthAdminTab) {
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

  return (
    <div
      className={className}
      style={{
        fontFamily:
          "var(--oauth-font, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif)",
        color: "var(--oauth-text, #111827)",
        maxWidth: "var(--oauth-max-width, 960px)",
      }}
    >
      <div
        style={{
          display: "flex",
          gap: "0",
          borderBottom: "2px solid var(--oauth-border, #e5e7eb)",
          marginBottom: "16px",
        }}
      >
        {TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            style={{
              padding: "8px 16px",
              border: "none",
              borderBottom:
                activeTab === tab.key
                  ? "2px solid var(--oauth-tab-active-border, #2563eb)"
                  : "2px solid transparent",
              marginBottom: "-2px",
              background: "none",
              fontSize: "14px",
              fontWeight: activeTab === tab.key ? 600 : 400,
              color:
                activeTab === tab.key
                  ? "var(--oauth-tab-active-text, #2563eb)"
                  : "var(--oauth-tab-text, #6b7280)",
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "providers" && (
        <ProvidersTab
          api={api}
          siteUrl={siteUrl}
          usePerProviderCallbacks={usePerProviderCallbacks}
          view={hashState.view ?? "list"}
          selectedProvider={hashState.provider}
          onShowList={() => updateHashState({ tab: "providers", view: "list" })}
          onSelectProvider={(provider) =>
            updateHashState({ tab: "providers", view: "detail", provider })
          }
        />
      )}
      {activeTab === "connections" && (
        <ConnectionsTab
          api={api}
          apiTestConfigs={apiTestConfigs}
          filterProvider={hashState.filterProvider}
          selectedConnection={
            hashState.connectionUserId && hashState.connectionProvider
              ? {
                  userId: hashState.connectionUserId,
                  provider: hashState.connectionProvider,
                }
              : undefined
          }
          onFilterProviderChange={(provider) =>
            updateHashState({
              tab: "connections",
              filterProvider: provider || undefined,
            })
          }
          onBackToList={() =>
            updateHashState({
              tab: "connections",
              filterProvider: hashState.filterProvider,
            })
          }
          onSelectConnection={(connection) =>
            updateHashState({
              tab: "connections",
              filterProvider: hashState.filterProvider,
              connectionUserId: connection.userId,
              connectionProvider: connection.provider,
            })
          }
        />
      )}
      {activeTab === "health" && <HealthTab api={api} />}
    </div>
  );
}
