import { useQuery, useMutation } from "convex/react";
import React, { useState } from "react";

import type { ProviderApiTestConfigs } from "./apiTestConfig.js";
import { TokenDetail } from "./TokenDetail.js";
import type { OAuthAdminApi, ConnectionInfo, ProviderInfo } from "./types.js";

interface ConnectionsTabProps {
  api: OAuthAdminApi;
  apiTestConfigs?: ProviderApiTestConfigs;
  selectedConnection?: { userId: string; provider: string };
  filterProvider?: string;
  onSelectConnection: (connection: ConnectionInfo) => void;
  onBackToList: () => void;
  onFilterProviderChange: (provider: string) => void;
}

export function ConnectionsTab({
  api,
  apiTestConfigs,
  selectedConnection,
  filterProvider,
  onSelectConnection,
  onBackToList,
  onFilterProviderChange,
}: ConnectionsTabProps) {
  const [disconnecting, setDisconnecting] = useState<string | null>(null);

  const providers = useQuery(api.listProviders) as ProviderInfo[] | undefined;
  const connectionProviderFilter = selectedConnection?.provider ?? filterProvider;
  const connections = useQuery(
    api.listAllConnections,
    connectionProviderFilter ? { provider: connectionProviderFilter } : {},
  ) as ConnectionInfo[] | undefined;
  const deleteConnection = useMutation(api.deleteConnection);

  const selectedConnectionRecord =
    selectedConnection && connections
      ? (connections.find(
          (connection) =>
            connection.userId === selectedConnection.userId &&
            connection.provider === selectedConnection.provider,
        ) ?? null)
      : null;

  if (selectedConnectionRecord) {
    return (
      <TokenDetail
        api={api}
        connection={selectedConnectionRecord}
        onBack={onBackToList}
        apiTestConfigs={apiTestConfigs}
      />
    );
  }

  async function handleDisconnect(userId: string, provider: string) {
    const key = `${userId}:${provider}`;
    if (!confirm(`Disconnect user "${userId}" from "${provider}"?`)) {
      return;
    }
    setDisconnecting(key);
    try {
      await deleteConnection({ userId, provider });
    } finally {
      setDisconnecting(null);
    }
  }

  function formatExpiry(expiresAt: number): string {
    const diff = expiresAt - Date.now();
    if (diff < 0) return "Expired";
    if (diff < 60_000) return "< 1 min";
    if (diff < 3600_000) return `${Math.round(diff / 60_000)} min`;
    if (diff < 86400_000) return `${Math.round(diff / 3600_000)} hr`;
    return `${Math.round(diff / 86400_000)} days`;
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
          Connections
        </h2>
        <select
          value={filterProvider ?? ""}
          onChange={(e) => onFilterProviderChange(e.target.value)}
          style={{
            padding: "4px 8px",
            border: "1px solid var(--oauth-input-border, #d1d5db)",
            borderRadius: "4px",
            fontSize: "13px",
            backgroundColor: "var(--oauth-input-bg, #fff)",
            color: "var(--oauth-input-text, #111)",
          }}
        >
          <option value="">All providers</option>
          {providers?.map((p) => (
            <option key={p.provider} value={p.provider}>
              {p.provider}
            </option>
          ))}
        </select>
      </div>

      {connections === undefined ? (
        <div style={{ color: "var(--oauth-muted-text, #6b7280)", fontSize: "13px" }}>
          Loading...
        </div>
      ) : connections.length === 0 ? (
        <div style={{ color: "var(--oauth-muted-text, #6b7280)", fontSize: "13px" }}>
          No connections found.
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "13px",
            }}
          >
            <thead>
              <tr
                style={{
                  borderBottom: "2px solid var(--oauth-border, #e5e7eb)",
                  textAlign: "left",
                }}
              >
                <th style={TH_STYLE}>User ID</th>
                <th style={TH_STYLE}>Provider</th>
                <th style={TH_STYLE}>Email</th>
                <th style={TH_STYLE}>Scope</th>
                <th style={TH_STYLE}>Expiry</th>
                <th style={TH_STYLE}>Refresh</th>
                <th style={{ ...TH_STYLE, textAlign: "right" }}></th>
              </tr>
            </thead>
            <tbody>
              {connections.map((c) => {
                const key = `${c.userId}:${c.provider}`;
                const isExpired = c.expiresAt < Date.now();
                return (
                  <tr
                    key={key}
                    style={{
                      borderBottom: "1px solid var(--oauth-border, #e5e7eb)",
                    }}
                  >
                    <td style={TD_STYLE}>
                      <span style={{ fontFamily: "monospace", fontSize: "12px" }}>
                        {c.userId.length > 20 ? c.userId.slice(0, 20) + "..." : c.userId}
                      </span>
                    </td>
                    <td style={TD_STYLE}>{c.provider}</td>
                    <td style={TD_STYLE}>{c.accountEmail || "-"}</td>
                    <td style={TD_STYLE}>
                      <span
                        style={{
                          maxWidth: "200px",
                          display: "inline-block",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                        title={c.scope}
                      >
                        {c.scope}
                      </span>
                    </td>
                    <td style={TD_STYLE}>
                      <span
                        style={{
                          color: isExpired ? "var(--oauth-badge-error-text, #991b1b)" : "inherit",
                        }}
                      >
                        {formatExpiry(c.expiresAt)}
                      </span>
                    </td>
                    <td style={TD_STYLE}>{c.hasRefreshToken ? "Yes" : "No"}</td>
                    <td style={{ ...TD_STYLE, textAlign: "right" }}>
                      <div style={{ display: "flex", gap: "4px", justifyContent: "flex-end" }}>
                        <button
                          onClick={() => onSelectConnection(c)}
                          style={{
                            padding: "2px 8px",
                            borderRadius: "3px",
                            border: "1px solid var(--oauth-border, #e5e7eb)",
                            backgroundColor: "transparent",
                            color: "var(--oauth-btn-secondary-text, #374151)",
                            fontSize: "12px",
                            cursor: "pointer",
                          }}
                        >
                          View
                        </button>
                        <button
                          onClick={() => handleDisconnect(c.userId, c.provider)}
                          disabled={disconnecting === key}
                          style={{
                            padding: "2px 8px",
                            borderRadius: "3px",
                            border: "1px solid var(--oauth-border, #e5e7eb)",
                            backgroundColor: "transparent",
                            color: "var(--oauth-btn-danger-text, #dc2626)",
                            fontSize: "12px",
                            cursor: disconnecting === key ? "not-allowed" : "pointer",
                            opacity: disconnecting === key ? 0.6 : 1,
                          }}
                        >
                          Disconnect
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const TH_STYLE: React.CSSProperties = {
  padding: "6px 8px",
  fontSize: "12px",
  fontWeight: 600,
  color: "var(--oauth-label-text, #374151)",
  whiteSpace: "nowrap",
};

const TD_STYLE: React.CSSProperties = {
  padding: "8px",
  verticalAlign: "middle",
};
