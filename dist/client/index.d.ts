import { httpActionGeneric } from "convex/server";
import type { api } from "../component/_generated/api.js";
import { type OAuthProviderConfigs } from "../providerConfig.js";
import type { UseApi, RunQueryCtx, RunMutationCtx, RunActionCtx } from "./types.js";
export type { RunQueryCtx, RunMutationCtx, RunActionCtx };
export type ThirdPartyOAuthApi = UseApi<typeof api>;
export { OAuthError } from "../component/errors.js";
export type { OAuthErrorCode, OAuthErrorDetails } from "../component/errors.js";
export type { OAuthProviderConfig, OAuthProviderConfigs } from "../providerConfig.js";
export { SHAREABLE_STATE_TTL_MS } from "../component/public.js";
export interface OAuthClientOptions {
    /**
     * The app's Convex site URL (CONVEX_SITE_URL).
     * Used to construct the OAuth callback redirect URI.
     */
    siteUrl: string;
    /** Path for the OAuth callback handler. Defaults to "/oauth/callback" */
    callbackPath?: string;
    /**
     * URL to redirect the user to after a successful OAuth callback.
     * Can include {provider} placeholder. Defaults to "/".
     */
    afterCallbackRedirectUrl?: string;
    /**
     * When true, each provider gets its own callback path: /oauth/{provider}/callback.
     * When false (default), all providers share the single callbackPath.
     */
    usePerProviderCallbacks?: boolean;
    /**
     * App-owned provider definitions. These replace DB-backed provider config.
     */
    providers?: OAuthProviderConfigs;
    /**
     * Optional rate limiting hook. When provided, `check` is called before
     * `getAuthorizationUrl` and before `handleOAuthCallback` runs the token
     * exchange. Return `false` to reject the request; the client throws
     * `OAuthError` with `code: "RATE_LIMITED"` on rejection.
     *
     * The component does not bundle a counter store -- plug in
     * `@convex-dev/rate-limiter` or your own per-user/provider counter:
     *
     * ```ts
     * new OAuthClient(components.thirdPartyOAuth, {
     *   siteUrl,
     *   providers,
     *   rateLimit: {
     *     check: async ({ userId, provider, operation }) => {
     *       // return true to allow, false to reject
     *     },
     *   },
     * });
     * ```
     *
     * Default: no rate limiting.
     */
    rateLimit?: RateLimitHook;
}
export type RateLimitOperation = "authorizationUrl" | "callback";
export interface RateLimitCheckArgs {
    userId?: string;
    provider?: string;
    operation: RateLimitOperation;
}
export interface RateLimitHook {
    check: (ctx: RunMutationCtx | RunActionCtx, args: RateLimitCheckArgs) => Promise<boolean>;
}
export declare class OAuthClient {
    component: ThirdPartyOAuthApi;
    options: OAuthClientOptions;
    constructor(component: ThirdPartyOAuthApi, options: OAuthClientOptions);
    private get providers();
    private get callbackPath();
    private get redirectUri();
    private requireProviderConfig;
    private serializeProviderConfig;
    private assertRateLimit;
    private serializeProviderConfigs;
    /**
     * Get the redirect URI for a specific provider or the default one.
     * Useful for displaying in admin UIs so users know what to register
     * in their provider's developer console.
     */
    getRedirectUri(provider?: string): string;
    /**
     * Register or update an OAuth provider's configuration.
     * Call this once per provider (e.g. in a setup script or on app startup).
     */
    registerProvider(_ctx: RunMutationCtx, args: {
        provider: string;
        clientId: string;
        clientSecret: string;
        authorizationEndpoint: string;
        tokenEndpoint: string;
        refreshEndpoint?: string;
        revokeEndpoint?: string;
        userInfoEndpoint?: string;
        defaultScopes: string[];
        extraAuthParams?: Record<string, string>;
        usePKCE?: boolean;
    }): Promise<"created" | "updated">;
    /**
     * List registered providers (without exposing secrets).
     */
    listProviders(_ctx: RunQueryCtx): Promise<{
        provider: string;
        authorizationEndpoint: string;
        tokenEndpoint: string;
        refreshEndpoint: string | undefined;
        revokeEndpoint: string | undefined;
        defaultScopes: string[];
        usePKCE: boolean | undefined;
    }[]>;
    /**
     * Remove a provider and all its associated tokens.
     */
    removeProvider(_ctx: RunMutationCtx, provider: string): Promise<void>;
    /**
     * Generate an authorization URL for a user to begin the OAuth flow.
     * The frontend should redirect the user to this URL.
     *
     * The userId is a string identifier from your app -- whatever you use
     * to identify users (Convex auth userId, custom ID, etc).
     *
     * Per-request params in `extraParams` override provider-level defaults
     * set in `extraAuthParams` during `registerProvider`.
     *
     * Common Google params:
     *  - `login_hint`: email address to pre-fill in the account chooser
     *  - `prompt`: "consent" | "select_account" | "none" | "consent select_account"
     *  - `hd`: restrict to a Google Workspace domain (e.g. "example.com")
     *  - `include_granted_scopes`: "true" for incremental authorization
     *  - `access_type`: "offline" to get a refresh token (usually set at provider level)
     *
     * Use `loginHint` to target a specific email account (e.g. for multi-account flows).
     * Use `stateTtlMs` (e.g. SHAREABLE_STATE_TTL_MS) when the URL will be pasted into
     * a different browser session instead of used immediately.
     */
    getAuthorizationUrl(ctx: RunMutationCtx, args: {
        userId: string;
        provider: string;
        scopes?: string[];
        metadata?: Record<string, unknown>;
        extraParams?: Record<string, string>;
        loginHint?: string;
        stateTtlMs?: number;
    }): Promise<string>;
    /**
     * Get a valid access token for a user + provider.
     *
     * If the stored token is expired or about to expire, the component
     * automatically refreshes it using the stored refresh token.
     *
     * Returns a result object with success/error -- never throws for
     * expected failures (missing token, expired refresh, etc).
     *
     * Pass `accountEmail` when the user has multiple accounts connected for this
     * provider. If omitted and multiple accounts exist, returns an AMBIGUOUS_ACCOUNT error.
     */
    getValidToken(ctx: RunActionCtx, args: {
        userId: string;
        provider: string;
        accountEmail?: string;
    }): Promise<{
        success: boolean;
        accessToken?: string;
        expiresAt?: number;
        error?: string;
        errorCode?: string;
    }>;
    /**
     * Get connection info for a user + provider (without exposing raw tokens).
     *
     * Pass `accountEmail` when the user has multiple accounts connected for this provider.
     */
    getTokenInfo(ctx: RunQueryCtx, args: {
        userId: string;
        provider: string;
        accountEmail?: string;
    }): Promise<any>;
    /**
     * List all connected OAuth providers for a user.
     *
     * Returns one entry per connected account. A user with two Gmail accounts
     * will have two entries both with provider "google" but different accountEmail values.
     */
    listConnections(ctx: RunQueryCtx, args: {
        userId: string;
    }): Promise<any>;
    /**
     * Disconnect a provider for a user.
     *
     * Pass `accountEmail` when the user has multiple accounts connected for this
     * provider. If omitted and multiple accounts exist, throws AMBIGUOUS_ACCOUNT.
     */
    disconnect(ctx: RunMutationCtx, args: {
        userId: string;
        provider: string;
        accountEmail?: string;
    }): Promise<void>;
    /**
     * Revoke tokens at the provider (RFC 7009) and then delete the connection.
     *
     * Best-effort: if revocation fails, the DB record is still deleted.
     * Requires RunActionCtx because revocation involves an HTTP call.
     *
     * Pass `accountEmail` when the user has multiple accounts connected for this
     * provider. If omitted and multiple accounts exist, throws AMBIGUOUS_ACCOUNT.
     */
    revokeAndDisconnect(ctx: RunActionCtx, args: {
        userId: string;
        provider: string;
        accountEmail?: string;
    }): Promise<{
        revoked: boolean;
        deleted: boolean;
    }>;
    /**
     * List all connections across all users, with optional provider filter.
     */
    listAllConnections(ctx: RunQueryCtx, args?: {
        provider?: string;
    }): Promise<any>;
    /**
     * Paginated variant of listAllConnections. Prefer this when total token
     * counts may be large. Pass `paginationOpts` from `convex/server`'s
     * `paginationOptsValidator` or from `usePaginatedQuery` on the client.
     *
     * Does not support provider filter; filter on the returned page or call
     * listAllConnections with a provider for small admin queries.
     */
    listAllConnectionsPaginated(ctx: RunQueryCtx, args: {
        paginationOpts: {
            numItems: number;
            cursor: string | null;
            endCursor?: string | null;
            maximumRowsRead?: number;
            maximumBytesRead?: number;
        };
    }): Promise<any>;
    /**
     * Per-provider aggregate stats.
     */
    getProviderStats(ctx: RunQueryCtx): Promise<{
        provider: string;
        totalConnections: any;
        expiredCount: any;
        withRefreshToken: any;
    }[]>;
    /**
     * Returns a set of Convex function definitions that the consuming app
     * can re-export from a single module. This gives the React admin panel
     * a stable API shape to call via useQuery/useMutation/useAction.
     *
     * Usage:
     * ```ts
     * // convex/oauthAdmin.ts
     * import { oauthClient } from "./oauthSetup";
     * export const {
     *   listProviders, listAllConnections, getProviderStats, getTokenInfo,
     *   registerProvider, removeProvider, deleteConnection,
     *   cleanupExpiredStates, checkProviderHealth,
     * } = oauthClient.adminApi();
     * ```
     */
    adminApi(): {
        listProviders: import("convex/server").RegisteredQuery<"public", {}, Promise<{
            provider: string;
            authorizationEndpoint: string;
            tokenEndpoint: string;
            refreshEndpoint: string | undefined;
            revokeEndpoint: string | undefined;
            defaultScopes: string[];
            usePKCE: boolean | undefined;
            missingEnvVars: {
                field: string;
                envVar: string;
            }[] | undefined;
        }[]>>;
        getProvider: import("convex/server").RegisteredQuery<"public", {
            provider: string;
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
            missingEnvVars: {
                field: string;
                envVar: string;
            }[] | undefined;
        } | null>>;
        listAllConnections: import("convex/server").RegisteredQuery<"public", {
            provider?: string;
        }, Promise<any>>;
        listAllConnectionsPaginated: import("convex/server").RegisteredQuery<"public", {
            paginationOpts: {
                numItems: number;
                cursor: string | null;
                endCursor?: string | null;
                maximumRowsRead?: number;
                maximumBytesRead?: number;
            };
        }, Promise<any>>;
        getProviderStats: import("convex/server").RegisteredQuery<"public", {}, Promise<{
            provider: string;
            totalConnections: any;
            expiredCount: any;
            withRefreshToken: any;
        }[]>>;
        getTokenInfo: import("convex/server").RegisteredQuery<"public", {
            userId: string;
            provider: string;
            accountEmail?: string;
        }, Promise<any>>;
        registerProvider: import("convex/server").RegisteredMutation<"public", {
            provider?: string;
        }, Promise<never>>;
        removeProvider: import("convex/server").RegisteredMutation<"public", {
            provider: string;
        }, Promise<any>>;
        getAuthorizationUrl: import("convex/server").RegisteredMutation<"public", {
            userId: string;
            provider: string;
            scopes?: string[];
            redirectUri: string;
            metadata?: string;
            extraParams?: string;
        }, Promise<any>>;
        deleteConnection: import("convex/server").RegisteredMutation<"public", {
            userId: string;
            provider: string;
            accountEmail?: string;
        }, Promise<any>>;
        revokeAndDeleteConnection: import("convex/server").RegisteredAction<"public", {
            userId: string;
            provider: string;
            accountEmail?: string;
        }, Promise<any>>;
        cleanupExpiredStates: import("convex/server").RegisteredMutation<"public", {}, Promise<any>>;
        checkProviderHealth: import("convex/server").RegisteredAction<"public", {
            provider?: string;
        }, Promise<any>>;
        refreshToken: import("convex/server").RegisteredAction<"public", {
            userId: string;
            provider: string;
            accountEmail?: string;
        }, Promise<any>>;
        testProviderApi: import("convex/server").RegisteredAction<"public", {
            userId: string;
            provider: string;
            test: string;
            testConfig?: {
                method: string;
                url: string;
                bodyTemplate?: string;
                bodyTransform?: string;
                extraHeaders?: Record<string, string>;
                fieldValues?: Record<string, string>;
            };
        }, Promise<any>>;
    };
    updateWebhookInfo(ctx: RunMutationCtx, args: {
        userId: string;
        provider: string;
        webhookChannelId: string;
        webhookExpiration: number;
        accountEmail?: string;
    }): Promise<void>;
    /**
     * Persist an opaque incremental-sync cursor for a connection (Gmail's
     * historyId, Calendar's syncToken, ...). The component never interprets
     * this value; it's stored and handed back via getTokenByWebhookChannel /
     * getTokenInfo so a webhook handler can resume from the last position.
     *
     * Pass `accountEmail` when the user has multiple accounts connected for
     * this provider.
     */
    updateWebhookCursor(ctx: RunMutationCtx, args: {
        userId: string;
        provider: string;
        webhookCursor: string;
        accountEmail?: string;
    }): Promise<void>;
    getTokenByWebhookChannel(ctx: RunQueryCtx, args: {
        webhookChannelId: string;
    }): Promise<any>;
    /**
     * Validate the health of one or all registered OAuth providers.
     *
     * Checks configuration completeness, endpoint reachability, and
     * credential presence. Safe to run on a cron -- it only makes
     * lightweight probe requests and never sends real credentials.
     *
     * Pass `provider` to check a single provider, or omit it to check all.
     */
    checkProviderHealth(ctx: RunActionCtx, args?: {
        provider?: string;
    }): Promise<any>;
    /**
     * Register the OAuth callback HTTP route.
     *
     * This is the endpoint that the OAuth provider redirects the user to
     * after authorization. It exchanges the code for tokens, stores them,
     * and redirects the user back to your app.
     */
    registerRoutes(http: HttpRouter, routeOptions?: {
        path?: string;
        method?: "GET" | "POST";
    }): void;
    /**
     * Register a per-provider callback route at /oauth/{provider}/callback.
     * Uses the same handleOAuthCallback handler as registerRoutes.
     */
    registerProviderRoute(http: HttpRouter, provider: string, routeOptions?: {
        method?: "GET" | "POST";
    }): void;
    /**
     * Register per-provider callback routes for multiple providers.
     * Convenience wrapper around registerProviderRoute.
     */
    registerAllProviderRoutes(http: HttpRouter, providers: string[], routeOptions?: {
        method?: "GET" | "POST";
    }): void;
    /**
     * Handle the OAuth callback directly if you need more control
     * than registerRoutes provides.
     */
    handleOAuthCallback(ctx: HttpActionCtx, request: Request): Promise<Response>;
    /**
     * Register a webhook receiver HTTP route.
     */
    registerWebhookRoute(http: HttpRouter, handler: WebhookHandler, routeOptions?: {
        path?: string;
    }): void;
}
type HttpRouter = {
    route: (opts: {
        path: string;
        method: string;
        handler: ReturnType<typeof httpActionGeneric>;
    }) => void;
};
type HttpActionCtx = RunActionCtx;
export type WebhookHandler = (ctx: HttpActionCtx, request: Request, client: OAuthClient) => Promise<Response>;
//# sourceMappingURL=index.d.ts.map