import { useQuery, useAction } from "convex/react";
import React, { useState } from "react";

import { StatusBadge } from "./StatusBadge.js";
import type { OAuthAdminApi, ProviderInfo, HealthCheckResult } from "./types.js";

interface HealthTabProps {
  api: OAuthAdminApi;
}

export function HealthTab({ api }: HealthTabProps) {
  const providers = useQuery(api.listProviders) as ProviderInfo[] | undefined;
  const checkProviderHealth = useAction(api.checkProviderHealth);

  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<HealthCheckResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRun() {
    setRunning(true);
    setError(null);
    try {
      const res = (await checkProviderHealth(
        selectedProvider ? { provider: selectedProvider } : {},
      )) as HealthCheckResult[];
      setResults(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  }

  return (
    <div>
      <h2
        style={{
          margin: "0 0 12px",
          fontSize: "16px",
          fontWeight: 600,
          color: "var(--oauth-heading-text, #111)",
        }}
      >
        Health Check
      </h2>

      <div style={{ display: "flex", gap: "8px", alignItems: "center", marginBottom: "16px" }}>
        <select
          value={selectedProvider}
          onChange={(e) => setSelectedProvider(e.target.value)}
          style={{
            padding: "6px 8px",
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
        <button
          onClick={handleRun}
          disabled={running}
          style={{
            padding: "6px 14px",
            borderRadius: "4px",
            border: "none",
            backgroundColor: "var(--oauth-btn-primary-bg, #2563eb)",
            color: "var(--oauth-btn-primary-text, #fff)",
            fontSize: "13px",
            fontWeight: 500,
            cursor: running ? "not-allowed" : "pointer",
            opacity: running ? 0.6 : 1,
          }}
        >
          {running ? "Running..." : "Run Health Check"}
        </button>
      </div>

      {error && (
        <div
          style={{
            padding: "8px 12px",
            marginBottom: "12px",
            borderRadius: "4px",
            backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
            color: "var(--oauth-badge-error-text, #991b1b)",
            fontSize: "13px",
          }}
        >
          {error}
        </div>
      )}

      {results && (
        <div style={{ display: "grid", gap: "12px" }}>
          {results.length === 0 ? (
            <div style={{ color: "var(--oauth-muted-text, #6b7280)", fontSize: "13px" }}>
              No providers to check.
            </div>
          ) : (
            results.map((result) => (
              <div
                key={result.provider}
                style={{
                  border: "1px solid var(--oauth-border, #e5e7eb)",
                  borderRadius: "6px",
                  padding: "12px 16px",
                  backgroundColor: "var(--oauth-card-bg, #fff)",
                }}
              >
                <div
                  style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}
                >
                  <span
                    style={{
                      fontWeight: 600,
                      fontSize: "14px",
                      color: "var(--oauth-heading-text, #111)",
                    }}
                  >
                    {result.provider}
                  </span>
                  <StatusBadge status={result.status} />
                </div>
                <div style={{ display: "grid", gap: "4px" }}>
                  {result.checks.map((check, i) => (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        fontSize: "12px",
                      }}
                    >
                      <StatusBadge status={check.status} />
                      <span style={{ fontWeight: 500, color: "var(--oauth-label-text, #374151)" }}>
                        {check.name}
                      </span>
                      <span style={{ color: "var(--oauth-muted-text, #6b7280)" }}>
                        {check.message}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
