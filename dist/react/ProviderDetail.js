import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useQuery, useMutation } from "convex/react";
const FIELD_STYLE = {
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
const LABEL_STYLE = {
    display: "block",
    marginBottom: "4px",
    fontSize: "12px",
    fontWeight: 600,
    color: "var(--oauth-label-text, #374151)",
};
const backButtonStyle = {
    padding: "6px 14px",
    borderRadius: "4px",
    border: "1px solid var(--oauth-border, #e5e7eb)",
    backgroundColor: "var(--oauth-btn-secondary-bg, #fff)",
    color: "var(--oauth-btn-secondary-text, #374151)",
    fontSize: "13px",
    fontWeight: 500,
    cursor: "pointer",
};
export function ProviderDetail({ api, providerName, onBack, siteUrl, usePerProviderCallbacks, }) {
    const provider = useQuery(api.getProvider, {
        provider: providerName,
    });
    const getAuthorizationUrl = useMutation(api.getAuthorizationUrl);
    const missingFields = new Set(provider?.missingEnvVars?.map((m) => m.field) ?? []);
    function getRedirectUri() {
        if (!siteUrl)
            return null;
        if (usePerProviderCallbacks) {
            return `${siteUrl}/oauth/${providerName}/callback`;
        }
        return `${siteUrl}/oauth/callback`;
    }
    async function handleTestOAuth(extraParams) {
        if (!siteUrl) {
            return;
        }
        const url = await getAuthorizationUrl({
            userId: "__oauth_admin_test__",
            provider: providerName,
            redirectUri: getRedirectUri() ?? `${siteUrl}/oauth/callback`,
            extraParams: extraParams ? JSON.stringify(extraParams) : undefined,
        });
        window.open(url, "_blank", "noopener");
    }
    if (provider === undefined) {
        return (_jsx("div", { style: { color: "var(--oauth-muted-text, #6b7280)", fontSize: "13px" }, children: "Loading..." }));
    }
    if (provider === null) {
        return (_jsxs("div", { children: [_jsx("button", { onClick: onBack, style: backButtonStyle, children: "Back" }), _jsxs("div", { style: {
                        marginTop: "12px",
                        padding: "8px 12px",
                        borderRadius: "4px",
                        backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
                        color: "var(--oauth-badge-error-text, #991b1b)",
                        fontSize: "13px",
                    }, children: ["Provider \"", providerName, "\" not found in app config."] })] }));
    }
    const redirectUri = getRedirectUri();
    return (_jsxs("div", { children: [_jsxs("div", { style: {
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "12px",
                }, children: [_jsxs("div", { style: { display: "flex", alignItems: "center", gap: "10px" }, children: [_jsx("button", { onClick: onBack, style: backButtonStyle, children: "Back" }), _jsx("h2", { style: {
                                    margin: 0,
                                    fontSize: "16px",
                                    fontWeight: 600,
                                    color: "var(--oauth-heading-text, #111)",
                                }, children: provider.provider })] }), _jsxs("div", { style: { display: "flex", gap: "8px" }, children: [_jsx("button", { onClick: () => handleTestOAuth(), disabled: !siteUrl, style: {
                                    padding: "6px 14px",
                                    borderRadius: "4px",
                                    border: "none",
                                    backgroundColor: "var(--oauth-btn-primary-bg, #2563eb)",
                                    color: "var(--oauth-btn-primary-text, #fff)",
                                    fontSize: "13px",
                                    fontWeight: 500,
                                    cursor: siteUrl ? "pointer" : "not-allowed",
                                    opacity: siteUrl ? 1 : 0.6,
                                }, children: "Test OAuth Flow" }), _jsx("button", { onClick: () => handleTestOAuth({ access_type: "offline", prompt: "consent" }), disabled: !siteUrl, style: {
                                    padding: "6px 14px",
                                    borderRadius: "4px",
                                    border: "1px solid var(--oauth-border, #e5e7eb)",
                                    backgroundColor: "var(--oauth-btn-secondary-bg, #fff)",
                                    color: "var(--oauth-btn-secondary-text, #374151)",
                                    fontSize: "13px",
                                    fontWeight: 500,
                                    cursor: siteUrl ? "pointer" : "not-allowed",
                                    opacity: siteUrl ? 1 : 0.6,
                                }, children: "Test Offline Access" })] })] }), _jsx("div", { style: {
                    padding: "10px 12px",
                    marginBottom: "12px",
                    borderRadius: "4px",
                    backgroundColor: "var(--oauth-badge-info-bg, #dbeafe)",
                    color: "var(--oauth-badge-info-text, #1e40af)",
                    fontSize: "13px",
                }, children: "Provider settings are read from app config and are not editable in this panel." }), provider.missingEnvVars && provider.missingEnvVars.length > 0 && (_jsxs("div", { style: {
                    padding: "10px 12px",
                    marginBottom: "12px",
                    borderRadius: "4px",
                    backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
                    color: "var(--oauth-badge-error-text, #991b1b)",
                    fontSize: "13px",
                }, children: [_jsx("strong", { children: "Missing environment variables" }), _jsx("ul", { style: { margin: "4px 0 0", paddingLeft: "18px" }, children: provider.missingEnvVars.map((m) => (_jsxs("li", { children: [_jsx("code", { children: m.envVar }), " (", m.field, ")"] }, m.field))) })] })), _jsxs("div", { style: { display: "grid", gap: "10px", gridTemplateColumns: "1fr 1fr" }, children: [_jsx(ReadOnlyField, { label: "Provider", value: provider.provider }), _jsx(ReadOnlyField, { label: "Client ID", value: provider.clientId, warn: missingFields.has("clientId") }), _jsx(ReadOnlyField, { label: "Client Secret", value: provider.clientSecret, warn: missingFields.has("clientSecret") }), _jsx(ReadOnlyField, { label: "Authorization endpoint", value: provider.authorizationEndpoint, warn: missingFields.has("authorizationEndpoint") }), _jsx(ReadOnlyField, { label: "Token endpoint", value: provider.tokenEndpoint, warn: missingFields.has("tokenEndpoint") }), _jsx(ReadOnlyField, { label: "Refresh endpoint", value: provider.refreshEndpoint ?? provider.tokenEndpoint, warn: missingFields.has("refreshEndpoint") }), _jsx(ReadOnlyField, { label: "Revoke endpoint", value: provider.revokeEndpoint ?? "", warn: missingFields.has("revokeEndpoint") }), _jsx(ReadOnlyField, { label: "UserInfo endpoint", value: provider.userInfoEndpoint ?? "", warn: missingFields.has("userInfoEndpoint") }), _jsx(ReadOnlyField, { label: "Default scopes", value: provider.defaultScopes.join(", ") }), _jsx(ReadOnlyField, { label: "PKCE", value: provider.usePKCE ? "Enabled" : "Disabled" }), redirectUri && _jsx(ReadOnlyField, { label: "Redirect URI", value: redirectUri })] })] }));
}
function ReadOnlyField({ label, value, warn }) {
    return (_jsxs("div", { children: [_jsx("label", { style: LABEL_STYLE, children: label }), _jsx("input", { style: {
                    ...FIELD_STYLE,
                    ...(warn
                        ? {
                            borderColor: "var(--oauth-badge-error-text, #991b1b)",
                            backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
                        }
                        : {}),
                }, value: value, readOnly: true })] }));
}
//# sourceMappingURL=ProviderDetail.js.map