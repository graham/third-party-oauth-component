import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// Convex hooks imported from the peer dependency
import { useMutation } from "convex/react";
import { useState } from "react";
import { PROVIDER_PRESETS } from "./providerPresets.js";
const FIELD_STYLE = {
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
const LABEL_STYLE = {
    display: "block",
    marginBottom: "4px",
    fontSize: "12px",
    fontWeight: 600,
    color: "var(--oauth-label-text, #374151)",
};
const presetNames = Object.keys(PROVIDER_PRESETS);
export function ProviderForm({ api, onDone, siteUrl, usePerProviderCallbacks }) {
    const registerProvider = useMutation(api.registerProvider);
    const [provider, setProvider] = useState("");
    const [clientId, setClientId] = useState("");
    const [clientSecret, setClientSecret] = useState("");
    const [authorizationEndpoint, setAuthorizationEndpoint] = useState("");
    const [tokenEndpoint, setTokenEndpoint] = useState("");
    const [refreshEndpoint, setRefreshEndpoint] = useState("");
    const [revokeEndpoint, setRevokeEndpoint] = useState("");
    const [userInfoEndpoint, setUserInfoEndpoint] = useState("");
    const [defaultScopes, setDefaultScopes] = useState("");
    const [usePKCE, setUsePKCE] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(null);
    const [activePreset, setActivePreset] = useState(null);
    function handleProviderChange(value) {
        setProvider(value);
        const key = value.trim().toLowerCase();
        const preset = PROVIDER_PRESETS[key];
        if (preset) {
            setAuthorizationEndpoint(preset.authorizationEndpoint);
            setTokenEndpoint(preset.tokenEndpoint);
            setRefreshEndpoint(preset.refreshEndpoint ?? preset.tokenEndpoint);
            setRevokeEndpoint(preset.revokeEndpoint ?? "");
            setUserInfoEndpoint(preset.userInfoEndpoint ?? "");
            setDefaultScopes(preset.defaultScopes);
            setUsePKCE(preset.usePKCE);
            setActivePreset(key);
        }
        else {
            setActivePreset(null);
        }
    }
    function getRedirectUri() {
        const name = provider.trim().toLowerCase();
        if (!siteUrl || !name)
            return null;
        if (usePerProviderCallbacks) {
            return `${siteUrl}/oauth/${name}/callback`;
        }
        return `${siteUrl}/oauth/callback`;
    }
    const redirectUri = getRedirectUri();
    async function handleSubmit(e) {
        e.preventDefault();
        setError(null);
        setSubmitting(true);
        try {
            await registerProvider({
                provider: provider.trim(),
                clientId: clientId.trim(),
                clientSecret: clientSecret.trim(),
                authorizationEndpoint: authorizationEndpoint.trim(),
                tokenEndpoint: tokenEndpoint.trim(),
                refreshEndpoint: refreshEndpoint.trim() || undefined,
                revokeEndpoint: revokeEndpoint.trim() || undefined,
                userInfoEndpoint: userInfoEndpoint.trim() || undefined,
                defaultScopes: defaultScopes
                    .split(",")
                    .map((s) => s.trim())
                    .filter(Boolean),
                usePKCE,
            });
            onDone();
        }
        catch (err) {
            setError(err instanceof Error ? err.message : String(err));
        }
        finally {
            setSubmitting(false);
        }
    }
    return (_jsxs("form", { onSubmit: handleSubmit, style: {
            border: "1px solid var(--oauth-border, #e5e7eb)",
            borderRadius: "6px",
            padding: "16px",
            backgroundColor: "var(--oauth-card-bg, #f9fafb)",
        }, children: [_jsx("h3", { style: {
                    margin: "0 0 12px",
                    fontSize: "14px",
                    fontWeight: 600,
                    color: "var(--oauth-heading-text, #111)",
                }, children: "Register Provider" }), error && (_jsx("div", { style: {
                    padding: "8px 12px",
                    marginBottom: "12px",
                    borderRadius: "4px",
                    backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
                    color: "var(--oauth-badge-error-text, #991b1b)",
                    fontSize: "13px",
                }, children: error })), _jsxs("div", { style: { display: "grid", gap: "10px", gridTemplateColumns: "1fr 1fr" }, children: [_jsxs("div", { children: [_jsx("label", { style: LABEL_STYLE, children: "Provider name" }), _jsx("input", { style: FIELD_STYLE, list: "oauth-provider-presets", value: provider, onChange: (e) => handleProviderChange(e.target.value), placeholder: "google", required: true }), _jsx("datalist", { id: "oauth-provider-presets", children: presetNames.map((name) => (_jsx("option", { value: name, children: PROVIDER_PRESETS[name].displayName }, name))) })] }), _jsxs("div", { children: [_jsx("label", { style: LABEL_STYLE, children: "Default scopes (comma-separated)" }), _jsx("input", { style: FIELD_STYLE, value: defaultScopes, onChange: (e) => setDefaultScopes(e.target.value), placeholder: "email, profile" })] }), _jsxs("div", { children: [_jsx("label", { style: LABEL_STYLE, children: "Client ID" }), _jsx("input", { style: FIELD_STYLE, value: clientId, onChange: (e) => setClientId(e.target.value), required: true })] }), _jsxs("div", { children: [_jsx("label", { style: LABEL_STYLE, children: "Client secret" }), _jsx("input", { style: FIELD_STYLE, type: "password", value: clientSecret, onChange: (e) => setClientSecret(e.target.value), required: true })] }), _jsxs("div", { children: [_jsx("label", { style: LABEL_STYLE, children: "Authorization endpoint" }), _jsx("input", { style: FIELD_STYLE, value: authorizationEndpoint, onChange: (e) => setAuthorizationEndpoint(e.target.value), placeholder: "https://accounts.google.com/o/oauth2/v2/auth", required: true })] }), _jsxs("div", { children: [_jsx("label", { style: LABEL_STYLE, children: "Token endpoint" }), _jsx("input", { style: FIELD_STYLE, value: tokenEndpoint, onChange: (e) => setTokenEndpoint(e.target.value), placeholder: "https://oauth2.googleapis.com/token", required: true })] }), _jsxs("div", { children: [_jsx("label", { style: LABEL_STYLE, children: "Refresh endpoint (optional)" }), _jsx("input", { style: FIELD_STYLE, value: refreshEndpoint, onChange: (e) => setRefreshEndpoint(e.target.value), placeholder: "Defaults to token endpoint" })] }), _jsxs("div", { children: [_jsx("label", { style: LABEL_STYLE, children: "Revoke endpoint (optional)" }), _jsx("input", { style: FIELD_STYLE, value: revokeEndpoint, onChange: (e) => setRevokeEndpoint(e.target.value) })] }), _jsxs("div", { children: [_jsx("label", { style: LABEL_STYLE, children: "UserInfo endpoint (optional)" }), _jsx("input", { style: FIELD_STYLE, value: userInfoEndpoint, onChange: (e) => setUserInfoEndpoint(e.target.value) })] })] }), activePreset && (_jsx("div", { style: {
                    marginTop: "8px",
                    fontSize: "12px",
                    color: "var(--oauth-muted-text, #6b7280)",
                }, children: "Pre-filled from preset. Fields are editable." })), redirectUri && (_jsxs("div", { style: { marginTop: "10px" }, children: [_jsx("label", { style: LABEL_STYLE, children: "Redirect URI" }), _jsxs("div", { style: { display: "flex", gap: "6px", alignItems: "center" }, children: [_jsx("input", { style: {
                                    ...FIELD_STYLE,
                                    backgroundColor: "var(--oauth-input-readonly-bg, #f3f4f6)",
                                    cursor: "default",
                                }, value: redirectUri, readOnly: true }), _jsx("button", { type: "button", onClick: () => {
                                    void navigator.clipboard.writeText(redirectUri);
                                }, style: {
                                    padding: "6px 10px",
                                    borderRadius: "4px",
                                    border: "1px solid var(--oauth-border, #e5e7eb)",
                                    backgroundColor: "var(--oauth-btn-secondary-bg, #fff)",
                                    color: "var(--oauth-btn-secondary-text, #374151)",
                                    fontSize: "12px",
                                    cursor: "pointer",
                                    whiteSpace: "nowrap",
                                }, children: "Copy" })] }), _jsx("div", { style: {
                            marginTop: "4px",
                            fontSize: "11px",
                            color: "var(--oauth-muted-text, #6b7280)",
                        }, children: "Add this URI to your provider's OAuth app configuration." })] })), _jsx("div", { style: { marginTop: "10px" }, children: _jsxs("label", { style: {
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "var(--oauth-label-text, #374151)",
                        cursor: "pointer",
                    }, children: [_jsx("input", { type: "checkbox", checked: usePKCE, onChange: (e) => setUsePKCE(e.target.checked), style: { marginRight: "6px" } }), "Use PKCE"] }) }), _jsxs("div", { style: { marginTop: "12px", display: "flex", gap: "8px" }, children: [_jsx("button", { type: "submit", disabled: submitting, style: {
                            padding: "6px 14px",
                            borderRadius: "4px",
                            border: "none",
                            backgroundColor: "var(--oauth-btn-primary-bg, #2563eb)",
                            color: "var(--oauth-btn-primary-text, #fff)",
                            fontSize: "13px",
                            fontWeight: 500,
                            cursor: submitting ? "not-allowed" : "pointer",
                            opacity: submitting ? 0.6 : 1,
                        }, children: submitting ? "Registering..." : "Register" }), _jsx("button", { type: "button", onClick: onDone, style: {
                            padding: "6px 14px",
                            borderRadius: "4px",
                            border: "1px solid var(--oauth-border, #e5e7eb)",
                            backgroundColor: "var(--oauth-btn-secondary-bg, #fff)",
                            color: "var(--oauth-btn-secondary-text, #374151)",
                            fontSize: "13px",
                            fontWeight: 500,
                            cursor: "pointer",
                        }, children: "Cancel" })] })] }));
}
//# sourceMappingURL=ProviderForm.js.map