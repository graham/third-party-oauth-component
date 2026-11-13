import type { OAuthProviderConfig } from "../providerConfig.js";
/**
 * TTL convenience constant for shareable authorization URLs that are meant to
 * be pasted into a different browser or sent to another person.
 */
export declare const SHAREABLE_STATE_TTL_MS: number;
export declare function parseProviderConfig(serialized: string, provider: string): OAuthProviderConfig;
/**
 * Provider registration is app-owned in config, not persisted by the component.
 */
export declare const registerProvider: import("convex/server").RegisteredMutation<"public", {
    provider: string;
}, Promise<never>>;
/**
 * Remove a provider and all its associated tokens.
 */
export declare const removeProvider: import("convex/server").RegisteredMutation<"public", {
    provider: string;
}, Promise<null>>;
/**
 * Get a single provider's full config (masks the client secret).
 */
export declare const getProvider: import("convex/server").RegisteredQuery<"public", {
    provider: string;
    providerConfigs: string;
}, Promise<{
    provider: string;
    clientId: string;
    clientSecret: string;
    authorizationEndpoint: string;
    tokenEndpoint: string;
    refreshEndpoint: string | undefined;
    revokeEndpoint: string | undefined;
    userInfoEndpoint: string | undefined;
    defaultScopes: string[];
    usePKCE: boolean | undefined;
} | null>>;
/**
 * List registered providers (without exposing secrets).
 */
export declare const listProviders: import("convex/server").RegisteredQuery<"public", {
    providerConfigs: string;
}, Promise<{
    provider: string;
    authorizationEndpoint: string;
    tokenEndpoint: string;
    refreshEndpoint: string | undefined;
    revokeEndpoint: string | undefined;
    defaultScopes: string[];
    usePKCE: boolean | undefined;
}[]>>;
/**
 * Generate an authorization URL for a user to begin the OAuth flow.
 *
 * Reads the provider config from the DB, creates a CSRF state token,
 * and returns the full URL the user should be redirected to.
 */
export declare const getAuthorizationUrl: import("convex/server").RegisteredMutation<"public", {
    extraParams?: string | undefined;
    loginHint?: string | undefined;
    metadata?: string | undefined;
    provider: string;
    providerConfig: string;
    redirectUri: string;
    scopes?: string[] | undefined;
    stateTtlMs?: number | undefined;
    userId: string;
}, Promise<string>>;
/**
 * Validate and consume a CSRF state token. Returns the state data or null.
 */
export declare const validateAndConsumeState: import("convex/server").RegisteredMutation<"public", {
    state: string;
}, Promise<{
    userId: string;
    provider: string;
    scopes: string;
    redirectUri: string;
    codeVerifier: string | undefined;
    metadata: string | undefined;
    providerConfig: string;
} | null>>;
/**
 * Exchange an authorization code for tokens and store them.
 *
 * This is an action because it makes HTTP calls to the provider's
 * token endpoint (and optionally userinfo endpoint).
 */
export declare const exchangeCodeForTokens: import("convex/server").RegisteredAction<"public", {
    code: string;
    state: string;
}, Promise<{
    success: boolean;
    error?: string;
    errorCode?: "STATE_INVALID" | "TOKEN_EXCHANGE_FAILED";
    provider?: string;
    accountEmail?: string;
}>>;
/**
 * Get a valid access token for a user+provider.
 *
 * If the current token is expired (or within 60s of expiry), the component
 * will attempt to refresh it using the stored refresh token and the
 * provider's token endpoint.
 */
export declare const getValidToken: import("convex/server").RegisteredAction<"public", {
    accountEmail?: string | undefined;
    provider: string;
    providerConfig?: string | undefined;
    userId: string;
}, Promise<{
    accessToken: string;
    expiresAt: number;
    success: true;
} | {
    error: string;
    errorCode: "AMBIGUOUS_ACCOUNT" | "PROVIDER_NOT_FOUND" | "TOKEN_EXPIRED_NO_REFRESH" | "TOKEN_NOT_FOUND" | "TOKEN_REFRESH_FAILED" | "TOKEN_REFRESH_IN_PROGRESS";
    success: false;
}>>;
export declare const storeTokens: import("convex/server").RegisteredMutation<"public", {
    accessToken: string;
    accountEmail?: string | undefined;
    accountId?: string | undefined;
    expiresAt: number;
    provider: string;
    rawTokenResponse?: string | undefined;
    refreshToken?: string | undefined;
    scope: string;
    tokenType: string;
    userId: string;
}, Promise<null>>;
export declare const getTokenInfo: import("convex/server").RegisteredQuery<"public", {
    accountEmail?: string | undefined;
    provider: string;
    userId: string;
}, Promise<{
    connected: true;
    accountEmail: string | undefined;
    scope: string;
    expiresAt: number;
    webhookChannelId: string | undefined;
    webhookCursor: string | undefined;
} | {
    error: true;
    errorCode: "AMBIGUOUS_ACCOUNT";
    message: string;
    accountEmails: string[];
} | null>>;
export declare const listConnections: import("convex/server").RegisteredQuery<"public", {
    userId: string;
}, Promise<{
    provider: string;
    accountEmail: string | undefined;
    accountId: string | undefined;
    scope: string;
    expiresAt: number;
    connected: true;
}[]>>;
export declare const deleteConnection: import("convex/server").RegisteredMutation<"public", {
    accountEmail?: string | undefined;
    provider: string;
    userId: string;
}, Promise<null>>;
export declare const revokeAndDeleteConnection: import("convex/server").RegisteredAction<"public", {
    accountEmail?: string | undefined;
    provider: string;
    providerConfig: string;
    userId: string;
}, Promise<{
    revoked: boolean;
    deleted: boolean;
    error?: string;
    errorCode?: "AMBIGUOUS_ACCOUNT" | "REVOKE_FAILED";
    accountEmails?: string[];
}>>;
export declare const updateWebhookInfo: import("convex/server").RegisteredMutation<"public", {
    accountEmail?: string | undefined;
    provider: string;
    userId: string;
    webhookChannelId: string;
    webhookExpiration: number;
}, Promise<null>>;
export declare const updateWebhookCursor: import("convex/server").RegisteredMutation<"public", {
    accountEmail?: string | undefined;
    provider: string;
    userId: string;
    webhookCursor: string;
}, Promise<null>>;
export declare const getTokenByWebhookChannel: import("convex/server").RegisteredQuery<"public", {
    webhookChannelId: string;
}, Promise<{
    userId: string;
    provider: string;
    accountEmail: string | undefined;
    webhookCursor: string | undefined;
} | null>>;
export declare const testProviderApi: import("convex/server").RegisteredAction<"public", {
    provider: string;
    providerConfig?: string | undefined;
    test: string;
    testConfig?: {
        bodyTemplate?: string | undefined;
        bodyTransform?: string | undefined;
        extraHeaders?: Record<string, string> | undefined;
        fieldValues?: Record<string, string> | undefined;
        method: string;
        url: string;
    } | undefined;
    userId: string;
}, Promise<{
    success: true;
    data: unknown;
} | {
    success: false;
    error: string;
}>>;
/**
 * Validate the health of one or all registered OAuth providers.
 *
 * Checks performed:
 *  1. config_exists       -- is the provider registered at all?
 *  2. credentials_present -- are clientId and clientSecret non-empty?
 *  3. endpoints_valid     -- are the endpoint URLs parseable?
 *  4. scopes_configured   -- are default scopes set?
 *  5. authorization_reachable -- can we reach the authorization endpoint? (HEAD request)
 *  6. token_reachable     -- can we reach the token endpoint? (HEAD/POST probe)
 *
 * Pass `provider` to check a single provider, or omit it to check all.
 * Safe to run on a cron -- it only makes lightweight HEAD requests and
 * never sends real credentials to the endpoints.
 */
export declare const checkProviderHealth: import("convex/server").RegisteredAction<"public", {
    provider?: string | undefined;
    providerConfigs: string;
}, Promise<{
    provider: string;
    status: "ok" | "warning" | "error";
    checks: Array<{
        name: string;
        status: "pass" | "warn" | "fail";
        message: string;
    }>;
}[]>>;
/**
 * List all token records across all users, with optional provider filter.
 * Intended for admin dashboards -- never expose raw tokens.
 */
export declare const listAllConnections: import("convex/server").RegisteredQuery<"public", {
    provider?: string | undefined;
}, Promise<{
    userId: string;
    provider: string;
    accountEmail: string | undefined;
    accountId: string | undefined;
    scope: string;
    expiresAt: number;
    hasRefreshToken: boolean;
}[]>>;
/**
 * Paginated variant of listAllConnections. Use this when the total number of
 * tokens may be large (thousands+). Returns a single page plus a cursor for
 * the next page.
 *
 * Does not support in-memory provider filter; filter on the client or use
 * listAllConnections with an explicit provider for small admin queries.
 */
export declare const listAllConnectionsPaginated: import("convex/server").RegisteredQuery<"public", {
    paginationOpts: {
        id?: number;
        endCursor?: string | null;
        maximumRowsRead?: number;
        maximumBytesRead?: number;
        numItems: number;
        cursor: string | null;
    };
}, Promise<{
    isDone: boolean;
    continueCursor: import("convex/server").Cursor;
    splitCursor?: import("convex/server").Cursor | null;
    pageStatus?: "SplitRecommended" | "SplitRequired" | null;
    page: {
        userId: string;
        provider: string;
        accountEmail: string | undefined;
        accountId: string | undefined;
        scope: string;
        expiresAt: number;
        hasRefreshToken: boolean;
    }[];
}>>;
/**
 * Per-provider aggregate stats: total connections, expired count,
 * connections with refresh tokens.
 */
export declare const getProviderStats: import("convex/server").RegisteredQuery<"public", {}, Promise<{
    provider: string;
    totalConnections: number;
    expiredCount: number;
    withRefreshToken: number;
}[]>>;
export declare const cleanupExpiredStates: import("convex/server").RegisteredMutation<"public", {}, Promise<number>>;
//# sourceMappingURL=public.d.ts.map