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
export type OAuthErrorCode = "PROVIDER_NOT_FOUND" | "STATE_INVALID" | "CALLBACK_MISSING_PARAMS" | "CALLBACK_PROVIDER_ERROR" | "TOKEN_EXCHANGE_FAILED" | "TOKEN_REFRESH_FAILED" | "TOKEN_NOT_FOUND" | "TOKEN_EXPIRED_NO_REFRESH" | "REVOKE_FAILED" | "TOKEN_REFRESH_IN_PROGRESS" | "AMBIGUOUS_ACCOUNT" | "INVALID_CONFIGURATION" | "RATE_LIMITED";
export interface OAuthErrorDetails {
    code: OAuthErrorCode;
    message: string;
    provider?: string;
    step?: string;
    httpStatus?: number;
    responseBody?: string;
}
export declare class OAuthError extends Error {
    readonly code: OAuthErrorCode;
    readonly provider?: string;
    readonly step?: string;
    readonly httpStatus?: number;
    readonly responseBody?: string;
    constructor(details: OAuthErrorDetails);
    toJSON(): OAuthErrorDetails;
}
/**
 * Redact known token-like fields from an arbitrary string so it's safe to
 * include in logs, persisted error fields, or error responses returned to
 * callers. Preserves structure/length roughly -- replaces only the values.
 */
export declare function redactTokenLikeFields(input: string): string;
/**
 * Normalize an optional loginHint argument to prevent log-injection and
 * unbounded storage abuse while preserving every reasonable value.
 *   - Strips ASCII control characters (including CR/LF/NUL/tab).
 *   - Caps length at LOGIN_HINT_MAX_LENGTH.
 *   - Returns undefined for empty/only-control-char inputs so the field
 *     behaves the same as if it were omitted.
 */
export declare function sanitizeLoginHint(hint: string | undefined): string | undefined;
//# sourceMappingURL=errors.d.ts.map