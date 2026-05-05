import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useQuery, useMutation } from "convex/react";
import { useState } from "react";
import { TokenDetail } from "./TokenDetail.js";
export function ConnectionsTab({ api, apiTestConfigs, selectedConnection, filterProvider, onSelectConnection, onBackToList, onFilterProviderChange, }) {
    const [disconnecting, setDisconnecting] = useState(null);
    const providers = useQuery(api.listProviders);
    const connectionProviderFilter = selectedConnection?.provider ?? filterProvider;
    const connections = useQuery(api.listAllConnections, connectionProviderFilter ? { provider: connectionProviderFilter } : {});
    const deleteConnection = useMutation(api.deleteConnection);
    const selectedConnectionRecord = selectedConnection && connections
        ? (connections.find((connection) => connection.userId === selectedConnection.userId &&
            connection.provider === selectedConnection.provider) ?? null)
        : null;
    if (selectedConnectionRecord) {
        return (_jsx(TokenDetail, { api: api, connection: selectedConnectionRecord, onBack: onBackToList, apiTestConfigs: apiTestConfigs }));
    }
    async function handleDisconnect(userId, provider) {
        const key = `${userId}:${provider}`;
        if (!confirm(`Disconnect user "${userId}" from "${provider}"?`)) {
            return;
        }
        setDisconnecting(key);
        try {
            await deleteConnection({ userId, provider });
        }
        finally {
            setDisconnecting(null);
        }
    }
    function formatExpiry(expiresAt) {
        const diff = expiresAt - Date.now();
        if (diff < 0)
            return "Expired";
        if (diff < 60_000)
            return "< 1 min";
        if (diff < 3600_000)
            return `${Math.round(diff / 60_000)} min`;
        if (diff < 86400_000)
            return `${Math.round(diff / 3600_000)} hr`;
        return `${Math.round(diff / 86400_000)} days`;
    }
    return (_jsxs("div", { children: [_jsxs("div", { style: {
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "12px",
                }, children: [_jsx("h2", { style: {
                            margin: 0,
                            fontSize: "16px",
                            fontWeight: 600,
                            color: "var(--oauth-heading-text, #111)",
                        }, children: "Connections" }), _jsxs("select", { value: filterProvider ?? "", onChange: (e) => onFilterProviderChange(e.target.value), style: {
                            padding: "4px 8px",
                            border: "1px solid var(--oauth-input-border, #d1d5db)",
                            borderRadius: "4px",
                            fontSize: "13px",
                            backgroundColor: "var(--oauth-input-bg, #fff)",
                            color: "var(--oauth-input-text, #111)",
                        }, children: [_jsx("option", { value: "", children: "All providers" }), providers?.map((p) => (_jsx("option", { value: p.provider, children: p.provider }, p.provider)))] })] }), connections === undefined ? (_jsx("div", { style: { color: "var(--oauth-muted-text, #6b7280)", fontSize: "13px" }, children: "Loading..." })) : connections.length === 0 ? (_jsx("div", { style: { color: "var(--oauth-muted-text, #6b7280)", fontSize: "13px" }, children: "No connections found." })) : (_jsx("div", { style: { overflowX: "auto" }, children: _jsxs("table", { style: {
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: "13px",
                    }, children: [_jsx("thead", { children: _jsxs("tr", { style: {
                                    borderBottom: "2px solid var(--oauth-border, #e5e7eb)",
                                    textAlign: "left",
                                }, children: [_jsx("th", { style: TH_STYLE, children: "User ID" }), _jsx("th", { style: TH_STYLE, children: "Provider" }), _jsx("th", { style: TH_STYLE, children: "Email" }), _jsx("th", { style: TH_STYLE, children: "Scope" }), _jsx("th", { style: TH_STYLE, children: "Expiry" }), _jsx("th", { style: TH_STYLE, children: "Refresh" }), _jsx("th", { style: { ...TH_STYLE, textAlign: "right" } })] }) }), _jsx("tbody", { children: connections.map((c) => {
                                const key = `${c.userId}:${c.provider}`;
                                const isExpired = c.expiresAt < Date.now();
                                return (_jsxs("tr", { style: {
                                        borderBottom: "1px solid var(--oauth-border, #e5e7eb)",
                                    }, children: [_jsx("td", { style: TD_STYLE, children: _jsx("span", { style: { fontFamily: "monospace", fontSize: "12px" }, children: c.userId.length > 20 ? c.userId.slice(0, 20) + "..." : c.userId }) }), _jsx("td", { style: TD_STYLE, children: c.provider }), _jsx("td", { style: TD_STYLE, children: c.accountEmail || "-" }), _jsx("td", { style: TD_STYLE, children: _jsx("span", { style: {
                                                    maxWidth: "200px",
                                                    display: "inline-block",
                                                    overflow: "hidden",
                                                    textOverflow: "ellipsis",
                                                    whiteSpace: "nowrap",
                                                }, title: c.scope, children: c.scope }) }), _jsx("td", { style: TD_STYLE, children: _jsx("span", { style: {
                                                    color: isExpired ? "var(--oauth-badge-error-text, #991b1b)" : "inherit",
                                                }, children: formatExpiry(c.expiresAt) }) }), _jsx("td", { style: TD_STYLE, children: c.hasRefreshToken ? "Yes" : "No" }), _jsx("td", { style: { ...TD_STYLE, textAlign: "right" }, children: _jsxs("div", { style: { display: "flex", gap: "4px", justifyContent: "flex-end" }, children: [_jsx("button", { onClick: () => onSelectConnection(c), style: {
                                                            padding: "2px 8px",
                                                            borderRadius: "3px",
                                                            border: "1px solid var(--oauth-border, #e5e7eb)",
                                                            backgroundColor: "transparent",
                                                            color: "var(--oauth-btn-secondary-text, #374151)",
                                                            fontSize: "12px",
                                                            cursor: "pointer",
                                                        }, children: "View" }), _jsx("button", { onClick: () => handleDisconnect(c.userId, c.provider), disabled: disconnecting === key, style: {
                                                            padding: "2px 8px",
                                                            borderRadius: "3px",
                                                            border: "1px solid var(--oauth-border, #e5e7eb)",
                                                            backgroundColor: "transparent",
                                                            color: "var(--oauth-btn-danger-text, #dc2626)",
                                                            fontSize: "12px",
                                                            cursor: disconnecting === key ? "not-allowed" : "pointer",
                                                            opacity: disconnecting === key ? 0.6 : 1,
                                                        }, children: "Disconnect" })] }) })] }, key));
                            }) })] }) }))] }));
}
const TH_STYLE = {
    padding: "6px 8px",
    fontSize: "12px",
    fontWeight: 600,
    color: "var(--oauth-label-text, #374151)",
    whiteSpace: "nowrap",
};
const TD_STYLE = {
    padding: "8px",
    verticalAlign: "middle",
};
//# sourceMappingURL=ConnectionsTab.js.map