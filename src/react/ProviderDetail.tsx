import { useQuery, useMutation } from "convex/react";
import React from "react";

import type { OAuthAdminApi, ProviderDetail as ProviderDetailType } from "./types.js";

interface ProviderDetailProps {
  api: OAuthAdminApi;
  providerName: string;
  onBack: () => void;
  siteUrl?: string;
  usePerProviderCallbacks?: boolean;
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
  backgroundColor: "var(--oauth-input-readonly-bg, #f3f4f6)",
  color: "var(--oauth-input-text, #111)",
};

const LABEL_STYLE: React.CSSProperties = {
  display: "block",
  marginBottom: "4px",
  fontSize: "12px",
  fontWeight: 600,
  color: "var(--oauth-label-text, #374151)",
};

const backButtonStyle: React.CSSProperties = {
  padding: "6px 14px",
  borderRadius: "4px",
  border: "1px solid var(--oauth-border, #e5e7eb)",
  backgroundColor: "var(--oauth-btn-secondary-bg, #fff)",
  color: "var(--oauth-btn-secondary-text, #374151)",
  fontSize: "13px",
  fontWeight: 500,
  cursor: "pointer",
};

export function ProviderDetail({
  api,
  providerName,
  onBack,
  siteUrl,
  usePerProviderCallbacks,
}: ProviderDetailProps) {
  const provider = useQuery(api.getProvider, {
    provider: providerName,
  }) as ProviderDetailType | null | undefined;
  const getAuthorizationUrl = useMutation(api.getAuthorizationUrl);

  const missingFields = new Set(provider?.missingEnvVars?.map((m) => m.field) ?? []);

  function getRedirectUri(): string | null {
    if (!siteUrl) return null;
    if (usePerProviderCallbacks) {
      return `${siteUrl}/oauth/${providerName}/callback`;
    }
    return `${siteUrl}/oauth/callback`;
  }

  async function handleTestOAuth(extraParams?: Record<string, string>) {
    if (!siteUrl) {
      return;
    }

    const url = await getAuthorizationUrl({
      userId: "__oauth_admin_test__",
      provider: providerName,
      redirectUri: getRedirectUri() ?? `${siteUrl}/oauth/callback`,
      extraParams: extraParams ? JSON.stringify(extraParams) : undefined,
    });
    window.open(url as string, "_blank", "noopener");
  }

  if (provider === undefined) {
    return (
      <div style={{ color: "var(--oauth-muted-text, #6b7280)", fontSize: "13px" }}>Loading...</div>
    );
  }

  if (provider === null) {
    return (
      <div>
        <button onClick={onBack} style={backButtonStyle}>
          Back
        </button>
        <div
          style={{
            marginTop: "12px",
            padding: "8px 12px",
            borderRadius: "4px",
            backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
            color: "var(--oauth-badge-error-text, #991b1b)",
            fontSize: "13px",
          }}
        >
          Provider "{providerName}" not found in app config.
        </div>
      </div>
    );
  }

  const redirectUri = getRedirectUri();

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
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <button onClick={onBack} style={backButtonStyle}>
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
            {provider.provider}
          </h2>
        </div>
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            onClick={() => handleTestOAuth()}
            disabled={!siteUrl}
            style={{
              padding: "6px 14px",
              borderRadius: "4px",
              border: "none",
              backgroundColor: "var(--oauth-btn-primary-bg, #2563eb)",
              color: "var(--oauth-btn-primary-text, #fff)",
              fontSize: "13px",
              fontWeight: 500,
              cursor: siteUrl ? "pointer" : "not-allowed",
              opacity: siteUrl ? 1 : 0.6,
            }}
          >
            Test OAuth Flow
          </button>
          <button
            onClick={() => handleTestOAuth({ access_type: "offline", prompt: "consent" })}
            disabled={!siteUrl}
            style={{
              padding: "6px 14px",
              borderRadius: "4px",
              border: "1px solid var(--oauth-border, #e5e7eb)",
              backgroundColor: "var(--oauth-btn-secondary-bg, #fff)",
              color: "var(--oauth-btn-secondary-text, #374151)",
              fontSize: "13px",
              fontWeight: 500,
              cursor: siteUrl ? "pointer" : "not-allowed",
              opacity: siteUrl ? 1 : 0.6,
            }}
          >
            Test Offline Access
          </button>
        </div>
      </div>

      <div
        style={{
          padding: "10px 12px",
          marginBottom: "12px",
          borderRadius: "4px",
          backgroundColor: "var(--oauth-badge-info-bg, #dbeafe)",
          color: "var(--oauth-badge-info-text, #1e40af)",
          fontSize: "13px",
        }}
      >
        Provider settings are read from app config and are not editable in this panel.
      </div>

      {provider.missingEnvVars && provider.missingEnvVars.length > 0 && (
        <div
          style={{
            padding: "10px 12px",
            marginBottom: "12px",
            borderRadius: "4px",
            backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
            color: "var(--oauth-badge-error-text, #991b1b)",
            fontSize: "13px",
          }}
        >
          <strong>Missing environment variables</strong>
          <ul style={{ margin: "4px 0 0", paddingLeft: "18px" }}>
            {provider.missingEnvVars.map((m) => (
              <li key={m.field}>
                <code>{m.envVar}</code> ({m.field})
              </li>
            ))}
          </ul>
        </div>
      )}

      <div style={{ display: "grid", gap: "10px", gridTemplateColumns: "1fr 1fr" }}>
        <ReadOnlyField label="Provider" value={provider.provider} />
        <ReadOnlyField
          label="Client ID"
          value={provider.clientId}
          warn={missingFields.has("clientId")}
        />
        <ReadOnlyField
          label="Client Secret"
          value={provider.clientSecret}
          warn={missingFields.has("clientSecret")}
        />
        <ReadOnlyField
          label="Authorization endpoint"
          value={provider.authorizationEndpoint}
          warn={missingFields.has("authorizationEndpoint")}
        />
        <ReadOnlyField
          label="Token endpoint"
          value={provider.tokenEndpoint}
          warn={missingFields.has("tokenEndpoint")}
        />
        <ReadOnlyField
          label="Refresh endpoint"
          value={provider.refreshEndpoint ?? provider.tokenEndpoint}
          warn={missingFields.has("refreshEndpoint")}
        />
        <ReadOnlyField
          label="Revoke endpoint"
          value={provider.revokeEndpoint ?? ""}
          warn={missingFields.has("revokeEndpoint")}
        />
        <ReadOnlyField
          label="UserInfo endpoint"
          value={provider.userInfoEndpoint ?? ""}
          warn={missingFields.has("userInfoEndpoint")}
        />
        <ReadOnlyField label="Default scopes" value={provider.defaultScopes.join(", ")} />
        <ReadOnlyField label="PKCE" value={provider.usePKCE ? "Enabled" : "Disabled"} />
        {redirectUri && <ReadOnlyField label="Redirect URI" value={redirectUri} />}
      </div>
    </div>
  );
}

function ReadOnlyField({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div>
      <label style={LABEL_STYLE}>{label}</label>
      <input
        style={{
          ...FIELD_STYLE,
          ...(warn
            ? {
                borderColor: "var(--oauth-badge-error-text, #991b1b)",
                backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
              }
            : {}),
        }}
        value={value}
        readOnly
      />
    </div>
  );
}
