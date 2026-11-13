import { httpActionGeneric } from "convex/server";
import type { Auth, RoutableMethod } from "convex/server";
import type { ComponentApi } from "../component/_generated/component.js";
import { type OAuthProviderConfigs } from "../providerConfig.js";
import type { RunQueryCtx, RunMutationCtx, RunActionCtx } from "./types.js";
export type { RunQueryCtx, RunMutationCtx, RunActionCtx };
export type { ComponentApi };
/** @deprecated Use `ComponentApi`. */
export type ThirdPartyOAuthApi = ComponentApi;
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
export type AdminOperation = "listProviders" | "getProvider" | "listAllConnections" | "listAllConnectionsPaginated" | "getProviderStats" | "getTokenInfo" | "registerProvider" | "removeProvider" | "getAuthorizationUrl" | "deleteConnection" | "revokeAndDeleteConnection" | "cleanupExpiredStates" | "checkProviderHealth" | "refreshToken" | "testProviderApi";
/** Context available to the admin `authorize` hook in queries, mutations and actions. */
export type AdminAuthCtx = RunQueryCtx & {
    auth: Auth;
};
export interface AdminApiOptions {
    /**
     * Called before every admin function runs. The functions returned by
     * `adminApi()` are public Convex endpoints that can read tokens, mint
     * authorization URLs for any user, and delete connections, so this check
     * is required. Throw, or return `false`, to reject the call.
     *
     * ```ts
     * oauthClient.adminApi({
     *   authorize: async (ctx) => {
     *     const identity = await ctx.auth.getUserIdentity();
     *     return identity?.email === process.env.ADMIN_EMAIL;
     *   },
     * });
     * ```
     */
    authorize: (ctx: AdminAuthCtx, args: {
        operation: AdminOperation;
    }) => Promise<boolean | void>;
}
export interface RateLimitHook {
    check: (ctx: RunMutationCtx | RunActionCtx, args: RateLimitCheckArgs) => Promise<boolean>;
}
export declare class OAuthClient {
    component: ComponentApi;
    options: OAuthClientOptions;
    constructor(component: ComponentApi, options: OAuthClientOptions);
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
    }): Promise<{
        accountEmail?: string;
        connected: true;
        expiresAt: number;
        scope: string;
        webhookChannelId?: string;
        webhookCursor?: string;
    } | {
        accountEmails: Array<string>;
        error: true;
        errorCode: "AMBIGUOUS_ACCOUNT";
        message: string;
    } | null>;
    /**
     * List all connected OAuth providers for a user.
     *
     * Returns one entry per connected account. A user with two Gmail accounts
     * will have two entries both with provider "google" but different accountEmail values.
     */
    listConnections(ctx: RunQueryCtx, args: {
        userId: string;
    }): Promise<{
        accountEmail?: string;
        accountId?: string;
        connected: true;
        expiresAt: number;
        provider: string;
        scope: string;
    }[]>;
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
    }): Promise<{
        accountEmail?: string;
        accountId?: string;
        expiresAt: number;
        hasRefreshToken: boolean;
        provider: string;
        scope: string;
        userId: string;
    }[]>;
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
    }): Promise<{
        continueCursor: string;
        isDone: boolean;
        page: Array<{
            accountEmail?: string;
            accountId?: string;
            expiresAt: number;
            hasRefreshToken: boolean;
            provider: string;
            scope: string;
            userId: string;
        }>;
        pageStatus?: "SplitRecommended" | "SplitRequired" | null;
        splitCursor?: string | null;
    }>;
    /**
     * Per-provider aggregate stats.
     */
    getProviderStats(ctx: RunQueryCtx): Promise<{
        provider: string;
        totalConnections: number;
        expiredCount: number;
        withRefreshToken: number;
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
    adminApi(adminOptions: AdminApiOptions): {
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
        }, Promise<{
            accountEmail?: string;
            accountId?: string;
            expiresAt: number;
            hasRefreshToken: boolean;
            provider: string;
            scope: string;
            userId: string;
        }[]>>;
        listAllConnectionsPaginated: import("convex/server").RegisteredQuery<"public", {
            paginationOpts: {
                numItems: number;
                cursor: string | null;
                endCursor?: string | null;
                maximumRowsRead?: number;
                maximumBytesRead?: number;
            };
        }, Promise<{
            continueCursor: string;
            isDone: boolean;
            page: Array<{
                accountEmail?: string;
                accountId?: string;
                expiresAt: number;
                hasRefreshToken: boolean;
                provider: string;
                scope: string;
                userId: string;
            }>;
            pageStatus?: "SplitRecommended" | "SplitRequired" | null;
            splitCursor?: string | null;
        }>>;
        getProviderStats: import("convex/server").RegisteredQuery<"public", {}, Promise<{
            provider: string;
            totalConnections: number;
            expiredCount: number;
            withRefreshToken: number;
        }[]>>;
        getTokenInfo: import("convex/server").RegisteredQuery<"public", {
            userId: string;
            provider: string;
            accountEmail?: string;
        }, Promise<{
            accountEmail?: string;
            connected: true;
            expiresAt: number;
            scope: string;
            webhookChannelId?: string;
            webhookCursor?: string;
        } | {
            accountEmails: Array<string>;
            error: true;
            errorCode: "AMBIGUOUS_ACCOUNT";
            message: string;
        } | null>>;
        registerProvider: import("convex/server").RegisteredMutation<"public", {
            provider?: unknown;
        }, Promise<never>>;
        removeProvider: import("convex/server").RegisteredMutation<"public", {
            provider: string;
        }, Promise<null>>;
        getAuthorizationUrl: import("convex/server").RegisteredMutation<"public", {
            userId: string;
            provider: string;
            scopes?: string[];
            redirectUri: string;
            metadata?: string;
            extraParams?: string;
        }, Promise<string>>;
        deleteConnection: import("convex/server").RegisteredMutation<"public", {
            userId: string;
            provider: string;
            accountEmail?: string;
        }, Promise<null>>;
        revokeAndDeleteConnection: import("convex/server").RegisteredAction<"public", {
            userId: string;
            provider: string;
            accountEmail?: string;
        }, Promise<{
            accountEmails?: Array<string>;
            deleted: boolean;
            error?: string;
            errorCode?: "AMBIGUOUS_ACCOUNT" | "REVOKE_FAILED";
            revoked: boolean;
        }>>;
        cleanupExpiredStates: import("convex/server").RegisteredMutation<"public", {}, Promise<number>>;
        checkProviderHealth: import("convex/server").RegisteredAction<"public", {
            provider?: string;
        }, Promise<{
            checks: Array<{
                message: string;
                name: string;
                status: "pass" | "warn" | "fail";
            }>;
            provider: string;
            status: "ok" | "warning" | "error";
        }[]>>;
        refreshToken: import("convex/server").RegisteredAction<"public", {
            userId: string;
            provider: string;
            accountEmail?: string;
        }, Promise<{
            accessToken: string;
            expiresAt: number;
            success: true;
        } | {
            error: string;
            errorCode: "TOKEN_NOT_FOUND" | "AMBIGUOUS_ACCOUNT" | "TOKEN_EXPIRED_NO_REFRESH" | "PROVIDER_NOT_FOUND" | "TOKEN_REFRESH_IN_PROGRESS" | "TOKEN_REFRESH_FAILED";
            success: false;
        }>>;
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
        }, Promise<{
            data: any;
            success: true;
        } | {
            error: string;
            success: false;
        }>>;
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
    }): Promise<{
        accountEmail?: string;
        provider: string;
        userId: string;
        webhookCursor?: string;
    } | null>;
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
    }): Promise<{
        checks: Array<{
            message: string;
            name: string;
            status: "pass" | "warn" | "fail";
        }>;
        provider: string;
        status: "ok" | "warning" | "error";
    }[]>;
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
        method: RoutableMethod;
        handler: ReturnType<typeof httpActionGeneric>;
    }) => void;
};
type HttpActionCtx = RunActionCtx;
export type WebhookHandler = (ctx: HttpActionCtx, request: Request, client: OAuthClient) => Promise<Response>;
//# sourceMappingURL=index.d.ts.map