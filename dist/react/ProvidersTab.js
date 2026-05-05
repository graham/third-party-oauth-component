import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useQuery } from "convex/react";
import { ProviderDetail } from "./ProviderDetail.js";
import { StatusBadge } from "./StatusBadge.js";
export function ProvidersTab({ api, siteUrl, usePerProviderCallbacks, view, selectedProvider, onShowList, onSelectProvider, }) {
    const providers = useQuery(api.listProviders);
    const stats = useQuery(api.getProviderStats);
    const statsMap = new Map(stats?.map((s) => [s.provider, s]));
    if (view === "detail" && selectedProvider) {
        return (_jsx(ProviderDetail, { api: api, providerName: selectedProvider, onBack: onShowList, siteUrl: siteUrl, usePerProviderCallbacks: usePerProviderCallbacks }));
    }
    return (_jsxs("div", { children: [_jsx("div", { style: {
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "12px",
                }, children: _jsx("h2", { style: {
                        margin: 0,
                        fontSize: "16px",
                        fontWeight: 600,
                        color: "var(--oauth-heading-text, #111)",
                    }, children: "Providers" }) }), providers === undefined ? (_jsx("div", { style: { color: "var(--oauth-muted-text, #6b7280)", fontSize: "13px" }, children: "Loading..." })) : providers.length === 0 ? (_jsx("div", { style: { color: "var(--oauth-muted-text, #6b7280)", fontSize: "13px" }, children: "No providers registered." })) : (_jsx("div", { style: { display: "grid", gap: "10px" }, children: providers.map((p) => {
                    const providerStats = statsMap.get(p.provider);
                    return (_jsx("div", { style: {
                            border: "1px solid var(--oauth-border, #e5e7eb)",
                            borderRadius: "6px",
                            padding: "12px 16px",
                            backgroundColor: "var(--oauth-card-bg, #fff)",
                            cursor: "pointer",
                        }, onClick: () => onSelectProvider(p.provider), children: _jsxs("div", { style: {
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                            }, children: [_jsxs("div", { children: [_jsxs("div", { style: {
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "8px",
                                                marginBottom: "4px",
                                            }, children: [_jsx("span", { style: {
                                                        fontWeight: 600,
                                                        fontSize: "14px",
                                                        color: "var(--oauth-heading-text, #111)",
                                                    }, children: p.provider }), p.usePKCE && (_jsx("span", { style: {
                                                        fontSize: "11px",
                                                        padding: "1px 6px",
                                                        borderRadius: "3px",
                                                        backgroundColor: "var(--oauth-badge-info-bg, #dbeafe)",
                                                        color: "var(--oauth-badge-info-text, #1e40af)",
                                                    }, children: "PKCE" }))] }), _jsxs("div", { style: {
                                                fontSize: "12px",
                                                color: "var(--oauth-muted-text, #6b7280)",
                                                marginBottom: "2px",
                                            }, children: ["Scopes: ", p.defaultScopes.join(", ") || "none"] }), p.missingEnvVars && p.missingEnvVars.length > 0 && (_jsxs("div", { style: {
                                                fontSize: "12px",
                                                color: "var(--oauth-badge-error-text, #991b1b)",
                                                backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
                                                padding: "4px 8px",
                                                borderRadius: "4px",
                                                marginTop: "4px",
                                            }, children: ["Missing env vars:", " ", p.missingEnvVars.map((m) => `${m.envVar} (${m.field})`).join(", ")] })), providerStats && (_jsxs("div", { style: {
                                                fontSize: "12px",
                                                color: "var(--oauth-muted-text, #6b7280)",
                                                display: "flex",
                                                gap: "12px",
                                                marginTop: "4px",
                                            }, children: [_jsxs("span", { children: [providerStats.totalConnections, " connection", providerStats.totalConnections !== 1 ? "s" : ""] }), providerStats.expiredCount > 0 && (_jsxs("span", { children: [_jsx(StatusBadge, { status: "warn" }), " ", providerStats.expiredCount, " expired"] })), _jsxs("span", { children: [providerStats.withRefreshToken, " with refresh token"] })] }))] }), _jsx("span", { style: { fontSize: "12px", color: "var(--oauth-muted-text, #6b7280)" }, children: "Config-managed" })] }) }, p.provider));
                }) }))] }));
}
//# sourceMappingURL=ProvidersTab.js.map