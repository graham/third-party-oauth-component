import { useQuery } from "convex/react";
import React from "react";

import type { ProvidersView } from "./hashState.js";
import { ProviderDetail } from "./ProviderDetail.js";
import { StatusBadge } from "./StatusBadge.js";
import type { OAuthAdminApi, ProviderInfo, ProviderStats } from "./types.js";

interface ProvidersTabProps {
  api: OAuthAdminApi;
  siteUrl?: string;
  usePerProviderCallbacks?: boolean;
  view: ProvidersView;
  selectedProvider?: string;
  onShowList: () => void;
  onSelectProvider: (provider: string) => void;
}

export function ProvidersTab({
  api,
  siteUrl,
  usePerProviderCallbacks,
  view,
  selectedProvider,
  onShowList,
  onSelectProvider,
}: ProvidersTabProps) {
  const providers = useQuery(api.listProviders) as ProviderInfo[] | undefined;
  const stats = useQuery(api.getProviderStats) as ProviderStats[] | undefined;

  const statsMap = new Map(stats?.map((s) => [s.provider, s]));

  if (view === "detail" && selectedProvider) {
    return (
      <ProviderDetail
        api={api}
        providerName={selectedProvider}
        onBack={onShowList}
        siteUrl={siteUrl}
        usePerProviderCallbacks={usePerProviderCallbacks}
      />
    );
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "12px",
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: "16px",
            fontWeight: 600,
            color: "var(--oauth-heading-text, #111)",
          }}
        >
          Providers
        </h2>
      </div>

      {providers === undefined ? (
        <div style={{ color: "var(--oauth-muted-text, #6b7280)", fontSize: "13px" }}>
          Loading...
        </div>
      ) : providers.length === 0 ? (
        <div style={{ color: "var(--oauth-muted-text, #6b7280)", fontSize: "13px" }}>
          No providers registered.
        </div>
      ) : (
        <div style={{ display: "grid", gap: "10px" }}>
          {providers.map((p) => {
            const providerStats = statsMap.get(p.provider);
            return (
              <div
                key={p.provider}
                style={{
                  border: "1px solid var(--oauth-border, #e5e7eb)",
                  borderRadius: "6px",
                  padding: "12px 16px",
                  backgroundColor: "var(--oauth-card-bg, #fff)",
                  cursor: "pointer",
                }}
                onClick={() => onSelectProvider(p.provider)}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        marginBottom: "4px",
                      }}
                    >
                      <span
                        style={{
                          fontWeight: 600,
                          fontSize: "14px",
                          color: "var(--oauth-heading-text, #111)",
                        }}
                      >
                        {p.provider}
                      </span>
                      {p.usePKCE && (
                        <span
                          style={{
                            fontSize: "11px",
                            padding: "1px 6px",
                            borderRadius: "3px",
                            backgroundColor: "var(--oauth-badge-info-bg, #dbeafe)",
                            color: "var(--oauth-badge-info-text, #1e40af)",
                          }}
                        >
                          PKCE
                        </span>
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: "12px",
                        color: "var(--oauth-muted-text, #6b7280)",
                        marginBottom: "2px",
                      }}
                    >
                      Scopes: {p.defaultScopes.join(", ") || "none"}
                    </div>
                    {p.missingEnvVars && p.missingEnvVars.length > 0 && (
                      <div
                        style={{
                          fontSize: "12px",
                          color: "var(--oauth-badge-error-text, #991b1b)",
                          backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
                          padding: "4px 8px",
                          borderRadius: "4px",
                          marginTop: "4px",
                        }}
                      >
                        Missing env vars:{" "}
                        {p.missingEnvVars.map((m) => `${m.envVar} (${m.field})`).join(", ")}
                      </div>
                    )}
                    {providerStats && (
                      <div
                        style={{
                          fontSize: "12px",
                          color: "var(--oauth-muted-text, #6b7280)",
                          display: "flex",
                          gap: "12px",
                          marginTop: "4px",
                        }}
                      >
                        <span>
                          {providerStats.totalConnections} connection
                          {providerStats.totalConnections !== 1 ? "s" : ""}
                        </span>
                        {providerStats.expiredCount > 0 && (
                          <span>
                            <StatusBadge status="warn" /> {providerStats.expiredCount} expired
                          </span>
                        )}
                        <span>{providerStats.withRefreshToken} with refresh token</span>
                      </div>
                    )}
                  </div>
                  <span style={{ fontSize: "12px", color: "var(--oauth-muted-text, #6b7280)" }}>
                    Config-managed
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
