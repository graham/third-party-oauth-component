import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useQuery, useAction } from "convex/react";
import { useState } from "react";
import { StatusBadge } from "./StatusBadge.js";
export function HealthTab({ api }) {
    const providers = useQuery(api.listProviders);
    const checkProviderHealth = useAction(api.checkProviderHealth);
    const [selectedProvider, setSelectedProvider] = useState("");
    const [running, setRunning] = useState(false);
    const [results, setResults] = useState(null);
    const [error, setError] = useState(null);
    async function handleRun() {
        setRunning(true);
        setError(null);
        try {
            const res = (await checkProviderHealth(selectedProvider ? { provider: selectedProvider } : {}));
            setResults(res);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : String(err));
        }
        finally {
            setRunning(false);
        }
    }
    return (_jsxs("div", { children: [_jsx("h2", { style: {
                    margin: "0 0 12px",
                    fontSize: "16px",
                    fontWeight: 600,
                    color: "var(--oauth-heading-text, #111)",
                }, children: "Health Check" }), _jsxs("div", { style: { display: "flex", gap: "8px", alignItems: "center", marginBottom: "16px" }, children: [_jsxs("select", { value: selectedProvider, onChange: (e) => setSelectedProvider(e.target.value), style: {
                            padding: "6px 8px",
                            border: "1px solid var(--oauth-input-border, #d1d5db)",
                            borderRadius: "4px",
                            fontSize: "13px",
                            backgroundColor: "var(--oauth-input-bg, #fff)",
                            color: "var(--oauth-input-text, #111)",
                        }, children: [_jsx("option", { value: "", children: "All providers" }), providers?.map((p) => (_jsx("option", { value: p.provider, children: p.provider }, p.provider)))] }), _jsx("button", { onClick: handleRun, disabled: running, style: {
                            padding: "6px 14px",
                            borderRadius: "4px",
                            border: "none",
                            backgroundColor: "var(--oauth-btn-primary-bg, #2563eb)",
                            color: "var(--oauth-btn-primary-text, #fff)",
                            fontSize: "13px",
                            fontWeight: 500,
                            cursor: running ? "not-allowed" : "pointer",
                            opacity: running ? 0.6 : 1,
                        }, children: running ? "Running..." : "Run Health Check" })] }), error && (_jsx("div", { style: {
                    padding: "8px 12px",
                    marginBottom: "12px",
                    borderRadius: "4px",
                    backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
                    color: "var(--oauth-badge-error-text, #991b1b)",
                    fontSize: "13px",
                }, children: error })), results && (_jsx("div", { style: { display: "grid", gap: "12px" }, children: results.length === 0 ? (_jsx("div", { style: { color: "var(--oauth-muted-text, #6b7280)", fontSize: "13px" }, children: "No providers to check." })) : (results.map((result) => (_jsxs("div", { style: {
                        border: "1px solid var(--oauth-border, #e5e7eb)",
                        borderRadius: "6px",
                        padding: "12px 16px",
                        backgroundColor: "var(--oauth-card-bg, #fff)",
                    }, children: [_jsxs("div", { style: { display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }, children: [_jsx("span", { style: {
                                        fontWeight: 600,
                                        fontSize: "14px",
                                        color: "var(--oauth-heading-text, #111)",
                                    }, children: result.provider }), _jsx(StatusBadge, { status: result.status })] }), _jsx("div", { style: { display: "grid", gap: "4px" }, children: result.checks.map((check, i) => (_jsxs("div", { style: {
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "8px",
                                    fontSize: "12px",
                                }, children: [_jsx(StatusBadge, { status: check.status }), _jsx("span", { style: { fontWeight: 500, color: "var(--oauth-label-text, #374151)" }, children: check.name }), _jsx("span", { style: { color: "var(--oauth-muted-text, #6b7280)" }, children: check.message })] }, i))) })] }, result.provider)))) }))] }));
}
//# sourceMappingURL=HealthTab.js.map