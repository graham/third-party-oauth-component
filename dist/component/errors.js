/**
 * Structured error reporting for the OAuth component.
 *
 * Every error includes:
 *  - a machine-readable `code` for programmatic handling
 *  - a human-readable `message` with full context
 *  - the `provider` and `step` where the failure occurred
 *
 * All errors are logged via console.error before throwing so they
 * show up in the Convex dashboard logs even if the caller swallows them.
 */
export class OAuthError extends Error {
    code;
    provider;
    step;
    httpStatus;
    responseBody;
    constructor(details) {
        super(details.message);
        this.name = "OAuthError";
        this.code = details.code;
        this.provider = details.provider;
        this.step = details.step;
        this.httpStatus = details.httpStatus;
        this.responseBody = details.responseBody;
        // Always log so the error is visible in the Convex dashboard
        console.error(`[OAuth] ${details.code}` +
            (details.provider ? ` [${details.provider}]` : "") +
            (details.step ? ` (${details.step})` : "") +
            `: ${details.message}` +
            (details.httpStatus ? ` | HTTP ${details.httpStatus}` : "") +
            (details.responseBody ? ` | Response: ${truncate(details.responseBody, 500)}` : ""));
    }
    toJSON() {
        return {
            code: this.code,
            message: this.message,
            provider: this.provider,
            step: this.step,
            httpStatus: this.httpStatus,
            responseBody: this.responseBody,
        };
    }
}
function truncate(s, max) {
    return s.length > max ? s.slice(0, max) + "..." : s;
}
// Keys whose values may contain bearer tokens, refresh tokens, or client
// secrets that should never be logged, stored in DB, or returned in an
// error response body. Matches both JSON ("access_token": "...") and
// form-encoded (access_token=...) shapes that providers sometimes return
// in error payloads.
const SENSITIVE_JSON_PATTERN = /"(access_token|refresh_token|id_token|client_secret|assertion)"\s*:\s*"(?:\\.|[^"\\])*"/gi;
const SENSITIVE_FORM_PATTERN = /\b(access_token|refresh_token|id_token|client_secret|assertion)=([^&\s"]+)/gi;
/**
 * Redact known token-like fields from an arbitrary string so it's safe to
 * include in logs, persisted error fields, or error responses returned to
 * callers. Preserves structure/length roughly -- replaces only the values.
 */
export function redactTokenLikeFields(input) {
    return input
        .replace(SENSITIVE_JSON_PATTERN, (_m, key) => `"${key}":"[REDACTED]"`)
        .replace(SENSITIVE_FORM_PATTERN, (_m, key) => `${key}=[REDACTED]`);
}
// Max length for an OAuth login_hint. Far above any legitimate email; bounded
// mostly to prevent abuse of the oauthStates table as a storage pad and to
// keep authorization URLs reasonable.
const LOGIN_HINT_MAX_LENGTH = 256;
/**
 * Normalize an optional loginHint argument to prevent log-injection and
 * unbounded storage abuse while preserving every reasonable value.
 *   - Strips ASCII control characters (including CR/LF/NUL/tab).
 *   - Caps length at LOGIN_HINT_MAX_LENGTH.
 *   - Returns undefined for empty/only-control-char inputs so the field
 *     behaves the same as if it were omitted.
 */
export function sanitizeLoginHint(hint) {
    if (hint === undefined)
        return undefined;
    // eslint-disable-next-line no-control-regex
    const stripped = hint.replace(/[\x00-\x1f\x7f]/g, "");
    const capped = stripped.length > LOGIN_HINT_MAX_LENGTH ? stripped.slice(0, LOGIN_HINT_MAX_LENGTH) : stripped;
    return capped.length === 0 ? undefined : capped;
}
//# sourceMappingURL=errors.js.map