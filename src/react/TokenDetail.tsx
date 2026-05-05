import { useAction, useQuery } from "convex/react";
import type { FunctionReference } from "convex/server";
import React, { useState, useMemo } from "react";

import {
  getProviderApiTests,
  type ApiTestConfig,
  type ProviderApiTestConfigs,
} from "./apiTestConfig.js";
import type { OAuthAdminApi, ConnectionInfo } from "./types.js";

interface TokenDetailProps {
  api: OAuthAdminApi;
  connection: ConnectionInfo;
  onBack: () => void;
  apiTestConfigs?: ProviderApiTestConfigs;
}

const FIELD_STYLE: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "6px 8px",
  border: "1px solid var(--oauth-input-border, #d1d5db)",
  borderRadius: "4px",
  fontSize: "13px",
  fontFamily: "inherit",
  boxSizing: "border-box",
  backgroundColor: "var(--oauth-input-bg, #fff)",
  color: "var(--oauth-input-text, #111)",
};

const LABEL_STYLE: React.CSSProperties = {
  display: "block",
  marginBottom: "4px",
  fontSize: "12px",
  fontWeight: 600,
  color: "var(--oauth-label-text, #374151)",
};

const CARD_STYLE: React.CSSProperties = {
  border: "1px solid var(--oauth-border, #e5e7eb)",
  borderRadius: "6px",
  padding: "16px",
  backgroundColor: "var(--oauth-card-bg, #f9fafb)",
  marginBottom: "12px",
};

const BTN_STYLE: React.CSSProperties = {
  padding: "6px 14px",
  borderRadius: "4px",
  border: "1px solid var(--oauth-border, #e5e7eb)",
  backgroundColor: "var(--oauth-btn-secondary-bg, #fff)",
  color: "var(--oauth-btn-secondary-text, #374151)",
  fontSize: "13px",
  fontWeight: 500,
  cursor: "pointer",
};

const BTN_PRIMARY_STYLE: React.CSSProperties = {
  ...BTN_STYLE,
  border: "none",
  backgroundColor: "var(--oauth-btn-primary-bg, #2563eb)",
  color: "var(--oauth-btn-primary-text, #fff)",
};

interface TestResult {
  success: boolean;
  data?: unknown;
  error?: string;
}

function formatExpiry(expiresAt: number): string {
  const diff = expiresAt - Date.now();
  if (diff < 0) return "Expired";
  if (diff < 60_000) return "< 1 min";
  if (diff < 3600_000) return `${Math.round(diff / 60_000)} min`;
  if (diff < 86400_000) return `${Math.round(diff / 3600_000)} hr`;
  return `${Math.round(diff / 86400_000)} days`;
}

// ============================================================================
// Test panel -- extracted so the useAction hook only runs when the ref exists
// ============================================================================

interface TestPanelProps {
  actionRef: FunctionReference<"action", "public", any, any>;
  connection: ConnectionInfo;
  tests: ApiTestConfig[];
}

function TestPanel({ actionRef, connection, tests }: TestPanelProps) {
  const testProviderApi = useAction(actionRef);

  const [running, setRunning] = useState<string | null>(null);
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const initialFieldValues = useMemo(() => {
    const values: Record<string, string> = {};
    for (const test of tests) {
      for (const field of test.fields ?? []) {
        values[`${test.id}:${field.key}`] = field.defaultValue ?? "";
      }
    }
    return values;
  }, [tests]);

  const [fieldValues, setFieldValues] = useState<Record<string, string>>(initialFieldValues);

  function setFieldValue(testId: string, key: string, value: string) {
    setFieldValues((prev) => ({ ...prev, [`${testId}:${key}`]: value }));
  }

  function getFieldValue(testId: string, key: string): string {
    return fieldValues[`${testId}:${key}`] ?? "";
  }

  async function runUserInfoTest() {
    setRunning("userinfo");
    setResult(null);
    setError(null);
    try {
      const res = await testProviderApi({
        userId: connection.userId,
        provider: connection.provider,
        test: "userinfo",
      });
      setResult(res as TestResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(null);
    }
  }

  async function runConfigTest(config: ApiTestConfig) {
    setRunning(config.id);
    setResult(null);
    setError(null);

    const values: Record<string, string> = {};
    for (const field of config.fields ?? []) {
      values[field.key] = getFieldValue(config.id, field.key);
    }

    try {
      const res = await testProviderApi({
        userId: connection.userId,
        provider: connection.provider,
        test: config.id,
        testConfig: {
          method: config.method,
          url: config.url,
          bodyTemplate: config.bodyTemplate,
          bodyTransform: config.bodyTransform,
          extraHeaders: config.extraHeaders,
          fieldValues: values,
        },
      });
      setResult(res as TestResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(null);
    }
  }

  function isTestDisabled(config: ApiTestConfig): boolean {
    if (running !== null) return true;
    for (const field of config.fields ?? []) {
      if (field.required && !getFieldValue(config.id, field.key).trim()) {
        return true;
      }
    }
    return false;
  }

  return (
    <>
      {/* UserInfo test -- universal */}
      <div style={CARD_STYLE}>
        <h3
          style={{
            margin: "0 0 10px",
            fontSize: "14px",
            fontWeight: 600,
            color: "var(--oauth-heading-text, #111)",
          }}
        >
          UserInfo
        </h3>
        <p
          style={{
            margin: "0 0 10px",
            fontSize: "12px",
            color: "var(--oauth-muted-text, #6b7280)",
          }}
        >
          Fetch user info from the provider's userinfo endpoint to verify token validity and see
          account details.
        </p>
        <button
          onClick={runUserInfoTest}
          disabled={running !== null}
          style={{
            ...BTN_PRIMARY_STYLE,
            cursor: running ? "not-allowed" : "pointer",
            opacity: running ? 0.6 : 1,
          }}
        >
          {running === "userinfo" ? "Fetching..." : "Fetch UserInfo"}
        </button>
      </div>

      {/* Config-driven API tests */}
      {tests.map((config) => (
        <div key={config.id} style={CARD_STYLE}>
          <h3
            style={{
              margin: "0 0 10px",
              fontSize: "14px",
              fontWeight: 600,
              color: "var(--oauth-heading-text, #111)",
            }}
          >
            {config.name}
          </h3>
          <p
            style={{
              margin: "0 0 10px",
              fontSize: "12px",
              color: "var(--oauth-muted-text, #6b7280)",
            }}
          >
            {config.description}
          </p>
          {config.fields && config.fields.length > 0 && (
            <div style={{ display: "grid", gap: "8px", marginBottom: "10px" }}>
              {config.fields.map((field) => (
                <div key={field.key}>
                  <label style={LABEL_STYLE}>{field.label}</label>
                  {field.type === "textarea" ? (
                    <textarea
                      style={{ ...FIELD_STYLE, minHeight: "60px", resize: "vertical" }}
                      value={getFieldValue(config.id, field.key)}
                      onChange={(e) => setFieldValue(config.id, field.key, e.target.value)}
                      placeholder={field.placeholder}
                    />
                  ) : (
                    <input
                      style={FIELD_STYLE}
                      value={getFieldValue(config.id, field.key)}
                      onChange={(e) => setFieldValue(config.id, field.key, e.target.value)}
                      placeholder={field.placeholder}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
          <button
            onClick={() => runConfigTest(config)}
            disabled={isTestDisabled(config)}
            style={{
              ...BTN_PRIMARY_STYLE,
              cursor: isTestDisabled(config) ? "not-allowed" : "pointer",
              opacity: isTestDisabled(config) ? 0.6 : 1,
            }}
          >
            {running === config.id ? "Running..." : `Run ${config.name}`}
          </button>
        </div>
      ))}

      {/* Results */}
      {(result || error) && (
        <div style={CARD_STYLE}>
          <h3
            style={{
              margin: "0 0 10px",
              fontSize: "14px",
              fontWeight: 600,
              color: "var(--oauth-heading-text, #111)",
            }}
          >
            Result
          </h3>
          {error && (
            <div
              style={{
                padding: "8px 12px",
                borderRadius: "4px",
                backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
                color: "var(--oauth-badge-error-text, #991b1b)",
                fontSize: "13px",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              {error}
            </div>
          )}
          {result && !result.success && (
            <div
              style={{
                padding: "8px 12px",
                borderRadius: "4px",
                backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
                color: "var(--oauth-badge-error-text, #991b1b)",
                fontSize: "13px",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              {result.error}
            </div>
          )}
          {result && result.success && (
            <pre
              style={{
                margin: 0,
                padding: "10px",
                borderRadius: "4px",
                backgroundColor: "var(--oauth-input-readonly-bg, #f3f4f6)",
                color: "var(--oauth-input-text, #111)",
                fontSize: "12px",
                fontFamily: "monospace",
                overflow: "auto",
                maxHeight: "400px",
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
              }}
            >
              {JSON.stringify(result.data, null, 2)}
            </pre>
          )}
        </div>
      )}
    </>
  );
}

// ============================================================================
// Refresh button -- extracted so useAction only runs when the ref exists
// ============================================================================

interface RefreshButtonProps {
  actionRef: FunctionReference<"action", "public", any, any>;
  connection: ConnectionInfo;
}

function RefreshButton({ actionRef, connection }: RefreshButtonProps) {
  const refreshToken = useAction(actionRef);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshResult, setRefreshResult] = useState<{
    success: boolean;
    error?: string;
    expiresAt?: number;
  } | null>(null);

  async function handleRefresh() {
    setRefreshing(true);
    setRefreshResult(null);
    try {
      const res = await refreshToken({
        userId: connection.userId,
        provider: connection.provider,
      });
      setRefreshResult(res as { success: boolean; error?: string; expiresAt?: number });
    } catch (err) {
      setRefreshResult({ success: false, error: err instanceof Error ? err.message : String(err) });
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div style={{ marginTop: "12px" }}>
      <button
        onClick={handleRefresh}
        disabled={refreshing}
        style={{
          ...BTN_PRIMARY_STYLE,
          cursor: refreshing ? "not-allowed" : "pointer",
          opacity: refreshing ? 0.6 : 1,
        }}
      >
        {refreshing ? "Refreshing..." : "Refresh Token"}
      </button>
      {refreshResult && (
        <div
          style={{
            marginTop: "8px",
            padding: "6px 10px",
            borderRadius: "4px",
            fontSize: "12px",
            backgroundColor: refreshResult.success
              ? "var(--oauth-badge-ok-bg, #dcfce7)"
              : "var(--oauth-badge-error-bg, #fee2e2)",
            color: refreshResult.success
              ? "var(--oauth-badge-ok-text, #166534)"
              : "var(--oauth-badge-error-text, #991b1b)",
          }}
        >
          {refreshResult.success
            ? `Token refreshed. New expiry: ${refreshResult.expiresAt ? formatExpiry(refreshResult.expiresAt) : "unknown"}`
            : refreshResult.error}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// Main component
// ============================================================================

export function TokenDetail({ api, connection, onBack, apiTestConfigs }: TokenDetailProps) {
  const tokenInfo = useQuery(api.getTokenInfo, {
    userId: connection.userId,
    provider: connection.provider,
  }) as
    | {
        connected: boolean;
        accountEmail?: string;
        scope: string;
        expiresAt: number;
        webhookChannelId?: string;
      }
    | null
    | undefined;

  const isExpired = connection.expiresAt < Date.now();
  const tests = getProviderApiTests(apiTestConfigs, connection.provider);

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          marginBottom: "12px",
        }}
      >
        <button onClick={onBack} style={BTN_STYLE}>
          Back
        </button>
        <h2
          style={{
            margin: 0,
            fontSize: "16px",
            fontWeight: 600,
            color: "var(--oauth-heading-text, #111)",
          }}
        >
          Token: {connection.provider} /{" "}
          {connection.userId.length > 30
            ? connection.userId.slice(0, 30) + "..."
            : connection.userId}
        </h2>
      </div>

      {/* Connection info */}
      <div style={CARD_STYLE}>
        <h3
          style={{
            margin: "0 0 10px",
            fontSize: "14px",
            fontWeight: 600,
            color: "var(--oauth-heading-text, #111)",
          }}
        >
          Connection Info
        </h3>
        <div
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", fontSize: "13px" }}
        >
          <div>
            <span style={LABEL_STYLE}>User ID</span>
            <span style={{ fontFamily: "monospace", fontSize: "12px", wordBreak: "break-all" }}>
              {connection.userId}
            </span>
          </div>
          <div>
            <span style={LABEL_STYLE}>Provider</span>
            <span>{connection.provider}</span>
          </div>
          <div>
            <span style={LABEL_STYLE}>Email</span>
            <span>{connection.accountEmail || "-"}</span>
          </div>
          <div>
            <span style={LABEL_STYLE}>Token Expiry</span>
            <span
              style={{ color: isExpired ? "var(--oauth-badge-error-text, #991b1b)" : "inherit" }}
            >
              {formatExpiry(connection.expiresAt)}
            </span>
          </div>
          <div>
            <span style={LABEL_STYLE}>Refreshable</span>
            <span
              style={{
                color: connection.hasRefreshToken
                  ? "var(--oauth-badge-ok-text, #166534)"
                  : "var(--oauth-badge-error-text, #991b1b)",
              }}
            >
              {connection.hasRefreshToken ? "Yes" : "No"}
            </span>
          </div>
          <div>
            <span style={LABEL_STYLE}>Scopes</span>
            <span style={{ fontSize: "12px", wordBreak: "break-all" }}>{connection.scope}</span>
          </div>
          {tokenInfo?.webhookChannelId && (
            <div>
              <span style={LABEL_STYLE}>Webhook Channel</span>
              <span style={{ fontFamily: "monospace", fontSize: "12px" }}>
                {tokenInfo.webhookChannelId}
              </span>
            </div>
          )}
        </div>
        {api.refreshToken && connection.hasRefreshToken && (
          <RefreshButton actionRef={api.refreshToken} connection={connection} />
        )}
      </div>

      {/* Test panel -- only renders when testProviderApi is available */}
      {api.testProviderApi && (
        <TestPanel actionRef={api.testProviderApi} connection={connection} tests={tests} />
      )}
    </div>
  );
}
