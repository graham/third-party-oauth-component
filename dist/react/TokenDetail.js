import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useAction, useQuery } from "convex/react";
import { useState, useMemo } from "react";
import { getProviderApiTests, } from "./apiTestConfig.js";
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
const CARD_STYLE = {
    border: "1px solid var(--oauth-border, #e5e7eb)",
    borderRadius: "6px",
    padding: "16px",
    backgroundColor: "var(--oauth-card-bg, #f9fafb)",
    marginBottom: "12px",
};
const BTN_STYLE = {
    padding: "6px 14px",
    borderRadius: "4px",
    border: "1px solid var(--oauth-border, #e5e7eb)",
    backgroundColor: "var(--oauth-btn-secondary-bg, #fff)",
    color: "var(--oauth-btn-secondary-text, #374151)",
    fontSize: "13px",
    fontWeight: 500,
    cursor: "pointer",
};
const BTN_PRIMARY_STYLE = {
    ...BTN_STYLE,
    border: "none",
    backgroundColor: "var(--oauth-btn-primary-bg, #2563eb)",
    color: "var(--oauth-btn-primary-text, #fff)",
};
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
function TestPanel({ actionRef, connection, tests }) {
    const testProviderApi = useAction(actionRef);
    const [running, setRunning] = useState(null);
    const [result, setResult] = useState(null);
    const [error, setError] = useState(null);
    const initialFieldValues = useMemo(() => {
        const values = {};
        for (const test of tests) {
            for (const field of test.fields ?? []) {
                values[`${test.id}:${field.key}`] = field.defaultValue ?? "";
            }
        }
        return values;
    }, [tests]);
    const [fieldValues, setFieldValues] = useState(initialFieldValues);
    function setFieldValue(testId, key, value) {
        setFieldValues((prev) => ({ ...prev, [`${testId}:${key}`]: value }));
    }
    function getFieldValue(testId, key) {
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
            setResult(res);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : String(err));
        }
        finally {
            setRunning(null);
        }
    }
    async function runConfigTest(config) {
        setRunning(config.id);
        setResult(null);
        setError(null);
        const values = {};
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
            setResult(res);
        }
        catch (err) {
            setError(err instanceof Error ? err.message : String(err));
        }
        finally {
            setRunning(null);
        }
    }
    function isTestDisabled(config) {
        if (running !== null)
            return true;
        for (const field of config.fields ?? []) {
            if (field.required && !getFieldValue(config.id, field.key).trim()) {
                return true;
            }
        }
        return false;
    }
    return (_jsxs(_Fragment, { children: [_jsxs("div", { style: CARD_STYLE, children: [_jsx("h3", { style: {
                            margin: "0 0 10px",
                            fontSize: "14px",
                            fontWeight: 600,
                            color: "var(--oauth-heading-text, #111)",
                        }, children: "UserInfo" }), _jsx("p", { style: {
                            margin: "0 0 10px",
                            fontSize: "12px",
                            color: "var(--oauth-muted-text, #6b7280)",
                        }, children: "Fetch user info from the provider's userinfo endpoint to verify token validity and see account details." }), _jsx("button", { onClick: runUserInfoTest, disabled: running !== null, style: {
                            ...BTN_PRIMARY_STYLE,
                            cursor: running ? "not-allowed" : "pointer",
                            opacity: running ? 0.6 : 1,
                        }, children: running === "userinfo" ? "Fetching..." : "Fetch UserInfo" })] }), tests.map((config) => (_jsxs("div", { style: CARD_STYLE, children: [_jsx("h3", { style: {
                            margin: "0 0 10px",
                            fontSize: "14px",
                            fontWeight: 600,
                            color: "var(--oauth-heading-text, #111)",
                        }, children: config.name }), _jsx("p", { style: {
                            margin: "0 0 10px",
                            fontSize: "12px",
                            color: "var(--oauth-muted-text, #6b7280)",
                        }, children: config.description }), config.fields && config.fields.length > 0 && (_jsx("div", { style: { display: "grid", gap: "8px", marginBottom: "10px" }, children: config.fields.map((field) => (_jsxs("div", { children: [_jsx("label", { style: LABEL_STYLE, children: field.label }), field.type === "textarea" ? (_jsx("textarea", { style: { ...FIELD_STYLE, minHeight: "60px", resize: "vertical" }, value: getFieldValue(config.id, field.key), onChange: (e) => setFieldValue(config.id, field.key, e.target.value), placeholder: field.placeholder })) : (_jsx("input", { style: FIELD_STYLE, value: getFieldValue(config.id, field.key), onChange: (e) => setFieldValue(config.id, field.key, e.target.value), placeholder: field.placeholder }))] }, field.key))) })), _jsx("button", { onClick: () => runConfigTest(config), disabled: isTestDisabled(config), style: {
                            ...BTN_PRIMARY_STYLE,
                            cursor: isTestDisabled(config) ? "not-allowed" : "pointer",
                            opacity: isTestDisabled(config) ? 0.6 : 1,
                        }, children: running === config.id ? "Running..." : `Run ${config.name}` })] }, config.id))), (result || error) && (_jsxs("div", { style: CARD_STYLE, children: [_jsx("h3", { style: {
                            margin: "0 0 10px",
                            fontSize: "14px",
                            fontWeight: 600,
                            color: "var(--oauth-heading-text, #111)",
                        }, children: "Result" }), error && (_jsx("div", { style: {
                            padding: "8px 12px",
                            borderRadius: "4px",
                            backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
                            color: "var(--oauth-badge-error-text, #991b1b)",
                            fontSize: "13px",
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                        }, children: error })), result && !result.success && (_jsx("div", { style: {
                            padding: "8px 12px",
                            borderRadius: "4px",
                            backgroundColor: "var(--oauth-badge-error-bg, #fee2e2)",
                            color: "var(--oauth-badge-error-text, #991b1b)",
                            fontSize: "13px",
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                        }, children: result.error })), result && result.success && (_jsx("pre", { style: {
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
                        }, children: JSON.stringify(result.data, null, 2) }))] }))] }));
}
function RefreshButton({ actionRef, connection }) {
    const refreshToken = useAction(actionRef);
    const [refreshing, setRefreshing] = useState(false);
    const [refreshResult, setRefreshResult] = useState(null);
    async function handleRefresh() {
        setRefreshing(true);
        setRefreshResult(null);
        try {
            const res = await refreshToken({
                userId: connection.userId,
                provider: connection.provider,
            });
            setRefreshResult(res);
        }
        catch (err) {
            setRefreshResult({ success: false, error: err instanceof Error ? err.message : String(err) });
        }
        finally {
            setRefreshing(false);
        }
    }
    return (_jsxs("div", { style: { marginTop: "12px" }, children: [_jsx("button", { onClick: handleRefresh, disabled: refreshing, style: {
                    ...BTN_PRIMARY_STYLE,
                    cursor: refreshing ? "not-allowed" : "pointer",
                    opacity: refreshing ? 0.6 : 1,
                }, children: refreshing ? "Refreshing..." : "Refresh Token" }), refreshResult && (_jsx("div", { style: {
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
                }, children: refreshResult.success
                    ? `Token refreshed. New expiry: ${refreshResult.expiresAt ? formatExpiry(refreshResult.expiresAt) : "unknown"}`
                    : refreshResult.error }))] }));
}
// ============================================================================
// Main component
// ============================================================================
export function TokenDetail({ api, connection, onBack, apiTestConfigs }) {
    const tokenInfo = useQuery(api.getTokenInfo, {
        userId: connection.userId,
        provider: connection.provider,
    });
    const isExpired = connection.expiresAt < Date.now();
    const tests = getProviderApiTests(apiTestConfigs, connection.provider);
    return (_jsxs("div", { children: [_jsxs("div", { style: {
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    marginBottom: "12px",
                }, children: [_jsx("button", { onClick: onBack, style: BTN_STYLE, children: "Back" }), _jsxs("h2", { style: {
                            margin: 0,
                            fontSize: "16px",
                            fontWeight: 600,
                            color: "var(--oauth-heading-text, #111)",
                        }, children: ["Token: ", connection.provider, " /", " ", connection.userId.length > 30
                                ? connection.userId.slice(0, 30) + "..."
                                : connection.userId] })] }), _jsxs("div", { style: CARD_STYLE, children: [_jsx("h3", { style: {
                            margin: "0 0 10px",
                            fontSize: "14px",
                            fontWeight: 600,
                            color: "var(--oauth-heading-text, #111)",
                        }, children: "Connection Info" }), _jsxs("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px", fontSize: "13px" }, children: [_jsxs("div", { children: [_jsx("span", { style: LABEL_STYLE, children: "User ID" }), _jsx("span", { style: { fontFamily: "monospace", fontSize: "12px", wordBreak: "break-all" }, children: connection.userId })] }), _jsxs("div", { children: [_jsx("span", { style: LABEL_STYLE, children: "Provider" }), _jsx("span", { children: connection.provider })] }), _jsxs("div", { children: [_jsx("span", { style: LABEL_STYLE, children: "Email" }), _jsx("span", { children: connection.accountEmail || "-" })] }), _jsxs("div", { children: [_jsx("span", { style: LABEL_STYLE, children: "Token Expiry" }), _jsx("span", { style: { color: isExpired ? "var(--oauth-badge-error-text, #991b1b)" : "inherit" }, children: formatExpiry(connection.expiresAt) })] }), _jsxs("div", { children: [_jsx("span", { style: LABEL_STYLE, children: "Refreshable" }), _jsx("span", { style: {
                                            color: connection.hasRefreshToken
                                                ? "var(--oauth-badge-ok-text, #166534)"
                                                : "var(--oauth-badge-error-text, #991b1b)",
                                        }, children: connection.hasRefreshToken ? "Yes" : "No" })] }), _jsxs("div", { children: [_jsx("span", { style: LABEL_STYLE, children: "Scopes" }), _jsx("span", { style: { fontSize: "12px", wordBreak: "break-all" }, children: connection.scope })] }), tokenInfo?.webhookChannelId && (_jsxs("div", { children: [_jsx("span", { style: LABEL_STYLE, children: "Webhook Channel" }), _jsx("span", { style: { fontFamily: "monospace", fontSize: "12px" }, children: tokenInfo.webhookChannelId })] }))] }), api.refreshToken && connection.hasRefreshToken && (_jsx(RefreshButton, { actionRef: api.refreshToken, connection: connection }))] }), api.testProviderApi && (_jsx(TestPanel, { actionRef: api.testProviderApi, connection: connection, tests: tests }))] }));
}
//# sourceMappingURL=TokenDetail.js.map