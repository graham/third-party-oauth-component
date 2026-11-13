import { httpActionGeneric, queryGeneric, mutationGeneric, actionGeneric } from "convex/server";
import type { Auth, RoutableMethod } from "convex/server";
import { v } from "convex/values";

import type { ComponentApi } from "../component/_generated/component.js";
import {
  getProviderConfig,
  normalizeProviderConfigs,
  collectMissingEnvVars,
  isUnresolvedEnv,
  resolveEnvValue,
  type OAuthProviderConfig,
  type OAuthProviderConfigs,
} from "../providerConfig.js";
import type { RunQueryCtx, RunMutationCtx, RunActionCtx } from "./types.js";

export type { RunQueryCtx, RunMutationCtx, RunActionCtx };

export type { ComponentApi };
/** @deprecated Use `ComponentApi`. */
export type ThirdPartyOAuthApi = ComponentApi;

/**
 * Validate a post-callback redirect target. Accepts:
 *   - Relative paths starting with a single "/" (e.g. "/", "/settings").
 *   - Absolute http(s) URLs (e.g. "https://app.example.com/done?connected={provider}").
 * Rejects unsafe schemes (javascript:, data:, vbscript:, file:, ...) and
 * protocol-relative URLs ("//evil.com/...") that could hijack the origin.
 * The "{provider}" placeholder is substituted from a server-trusted value
 * at redirect time, so it does not need to be validated here.
 */
function isSafeRedirectTarget(value: string): boolean {
  if (value.startsWith("//")) return false;
  if (value.startsWith("/")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

import { OAuthError } from "../component/errors.js";

// Re-export for consumers
export { OAuthError } from "../component/errors.js";
export type { OAuthErrorCode, OAuthErrorDetails } from "../component/errors.js";
export type { OAuthProviderConfig, OAuthProviderConfigs } from "../providerConfig.js";
export { SHAREABLE_STATE_TTL_MS } from "../component/public.js";

// ============================================================================
// Client options
// ============================================================================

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

export type AdminOperation =
  | "listProviders"
  | "getProvider"
  | "listAllConnections"
  | "listAllConnectionsPaginated"
  | "getProviderStats"
  | "getTokenInfo"
  | "registerProvider"
  | "removeProvider"
  | "getAuthorizationUrl"
  | "deleteConnection"
  | "revokeAndDeleteConnection"
  | "cleanupExpiredStates"
  | "checkProviderHealth"
  | "refreshToken"
  | "testProviderApi";

/** Context available to the admin `authorize` hook in queries, mutations and actions. */
export type AdminAuthCtx = RunQueryCtx & { auth: Auth };
type AdminQueryCtx = AdminAuthCtx;
type AdminMutationCtx = RunMutationCtx & { auth: Auth };
type AdminActionCtx = RunActionCtx & { auth: Auth };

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
  authorize: (ctx: AdminAuthCtx, args: { operation: AdminOperation }) => Promise<boolean | void>;
}

/** Show only the last four characters of a secret. */
function maskSecret(secret: string): string {
  if (isUnresolvedEnv(secret)) return secret;
  return secret.length <= 4 ? "****" : `****${secret.slice(-4)}`;
}

export interface RateLimitHook {
  check: (ctx: RunMutationCtx | RunActionCtx, args: RateLimitCheckArgs) => Promise<boolean>;
}

// ============================================================================
// Client class
// ============================================================================

export class OAuthClient {
  public component: ComponentApi;
  public options: OAuthClientOptions;

  constructor(component: ComponentApi, options: OAuthClientOptions) {
    this.component = component;
    const resolvedAfterCallbackRedirectUrl = options.afterCallbackRedirectUrl
      ? resolveEnvValue(options.afterCallbackRedirectUrl)
      : undefined;
    if (
      resolvedAfterCallbackRedirectUrl !== undefined &&
      !isSafeRedirectTarget(resolvedAfterCallbackRedirectUrl)
    ) {
      throw new Error(
        `OAuthClient: afterCallbackRedirectUrl "${resolvedAfterCallbackRedirectUrl}" is not a safe redirect target. ` +
          `Use a relative path starting with "/" or an absolute http(s) URL.`,
      );
    }
    this.options = {
      ...options,
      siteUrl: resolveEnvValue(options.siteUrl),
      afterCallbackRedirectUrl: resolvedAfterCallbackRedirectUrl,
      providers: normalizeProviderConfigs(options.providers),
    };
  }

  private get providers(): OAuthProviderConfigs {
    return this.options.providers ?? {};
  }

  private get callbackPath(): string {
    return this.options.callbackPath ?? "/oauth/callback";
  }

  private get redirectUri(): string {
    return `${this.options.siteUrl}${this.callbackPath}`;
  }

  private requireProviderConfig(provider: string): OAuthProviderConfig {
    const config = getProviderConfig(this.providers, provider);
    if (!config) {
      throw new Error(`Provider "${provider}" is not defined in OAuthClient options.providers`);
    }

    const missing = collectMissingEnvVars(config);
    if (missing.length > 0) {
      const details = missing.map((m) => `${m.field} (env: ${m.envVar})`).join(", ");
      throw new Error(
        `Provider "${provider}" has missing environment variables: ${details}. ` +
          `Set these variables before attempting an OAuth flow.`,
      );
    }

    return config;
  }

  private serializeProviderConfig(provider: string): string {
    return JSON.stringify(this.requireProviderConfig(provider));
  }

  private async assertRateLimit(
    ctx: RunMutationCtx | RunActionCtx,
    args: RateLimitCheckArgs,
  ): Promise<void> {
    const rateLimit = this.options.rateLimit;
    if (!rateLimit) return;
    const allowed = await rateLimit.check(ctx, args);
    if (!allowed) {
      throw new OAuthError({
        code: "RATE_LIMITED",
        message:
          `Request rejected by configured rate limiter for operation "${args.operation}"` +
          (args.provider ? ` on provider "${args.provider}"` : "") +
          (args.userId ? ` (user "${args.userId}")` : ""),
        provider: args.provider,
        step: args.operation,
      });
    }
  }

  private serializeProviderConfigs(): string {
    return JSON.stringify(this.providers);
  }

  /**
   * Get the redirect URI for a specific provider or the default one.
   * Useful for displaying in admin UIs so users know what to register
   * in their provider's developer console.
   */
  getRedirectUri(provider?: string): string {
    if (provider && this.options.usePerProviderCallbacks) {
      return `${this.options.siteUrl}/oauth/${provider}/callback`;
    }
    return this.redirectUri;
  }

  // --------------------------------------------------------------------------
  // Provider management
  // --------------------------------------------------------------------------

  /**
   * Register or update an OAuth provider's configuration.
   * Call this once per provider (e.g. in a setup script or on app startup).
   */
  async registerProvider(
    _ctx: RunMutationCtx,
    args: {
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
    },
  ): Promise<"created" | "updated"> {
    void args;
    throw new Error(
      "registerProvider is no longer supported. Define providers in OAuthClient options.providers.",
    );
  }

  /**
   * List registered providers (without exposing secrets).
   */
  async listProviders(_ctx: RunQueryCtx) {
    return Object.values(this.providers).map((provider) => ({
      provider: provider.provider,
      authorizationEndpoint: provider.authorizationEndpoint,
      tokenEndpoint: provider.tokenEndpoint,
      refreshEndpoint: provider.refreshEndpoint,
      revokeEndpoint: provider.revokeEndpoint,
      defaultScopes: provider.defaultScopes,
      usePKCE: provider.usePKCE,
    }));
  }

  /**
   * Remove a provider and all its associated tokens.
   */
  async removeProvider(_ctx: RunMutationCtx, provider: string) {
    void provider;
    throw new Error(
      "removeProvider is no longer supported. Remove providers from app config instead.",
    );
  }

  // --------------------------------------------------------------------------
  // OAuth flow
  // --------------------------------------------------------------------------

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
  async getAuthorizationUrl(
    ctx: RunMutationCtx,
    args: {
      userId: string;
      provider: string;
      scopes?: string[];
      metadata?: Record<string, unknown>;
      extraParams?: Record<string, string>;
      loginHint?: string;
      stateTtlMs?: number;
    },
  ): Promise<string> {
    await this.assertRateLimit(ctx, {
      userId: args.userId,
      provider: args.provider,
      operation: "authorizationUrl",
    });

    const redirectUri = this.options.usePerProviderCallbacks
      ? this.getRedirectUri(args.provider)
      : this.redirectUri;

    return await ctx.runMutation(this.component.public.getAuthorizationUrl, {
      userId: args.userId,
      provider: args.provider,
      providerConfig: this.serializeProviderConfig(args.provider),
      scopes: args.scopes,
      redirectUri,
      metadata: args.metadata ? JSON.stringify(args.metadata) : undefined,
      extraParams: args.extraParams ? JSON.stringify(args.extraParams) : undefined,
      loginHint: args.loginHint,
      stateTtlMs: args.stateTtlMs,
    });
  }

  // --------------------------------------------------------------------------
  // Token access
  // --------------------------------------------------------------------------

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
  async getValidToken(
    ctx: RunActionCtx,
    args: { userId: string; provider: string; accountEmail?: string },
  ): Promise<{
    success: boolean;
    accessToken?: string;
    expiresAt?: number;
    error?: string;
    errorCode?: string;
  }> {
    return await ctx.runAction(this.component.public.getValidToken, {
      ...args,
      providerConfig: this.serializeProviderConfig(args.provider),
    });
  }

  /**
   * Get connection info for a user + provider (without exposing raw tokens).
   *
   * Pass `accountEmail` when the user has multiple accounts connected for this provider.
   */
  async getTokenInfo(
    ctx: RunQueryCtx,
    args: { userId: string; provider: string; accountEmail?: string },
  ) {
    return await ctx.runQuery(this.component.public.getTokenInfo, args);
  }

  /**
   * List all connected OAuth providers for a user.
   *
   * Returns one entry per connected account. A user with two Gmail accounts
   * will have two entries both with provider "google" but different accountEmail values.
   */
  async listConnections(ctx: RunQueryCtx, args: { userId: string }) {
    return await ctx.runQuery(this.component.public.listConnections, args);
  }

  /**
   * Disconnect a provider for a user.
   *
   * Pass `accountEmail` when the user has multiple accounts connected for this
   * provider. If omitted and multiple accounts exist, throws AMBIGUOUS_ACCOUNT.
   */
  async disconnect(
    ctx: RunMutationCtx,
    args: { userId: string; provider: string; accountEmail?: string },
  ) {
    await ctx.runMutation(this.component.public.deleteConnection, args);
  }

  /**
   * Revoke tokens at the provider (RFC 7009) and then delete the connection.
   *
   * Best-effort: if revocation fails, the DB record is still deleted.
   * Requires RunActionCtx because revocation involves an HTTP call.
   *
   * Pass `accountEmail` when the user has multiple accounts connected for this
   * provider. If omitted and multiple accounts exist, throws AMBIGUOUS_ACCOUNT.
   */
  async revokeAndDisconnect(
    ctx: RunActionCtx,
    args: { userId: string; provider: string; accountEmail?: string },
  ): Promise<{ revoked: boolean; deleted: boolean }> {
    return await ctx.runAction(this.component.public.revokeAndDeleteConnection, {
      userId: args.userId,
      provider: args.provider,
      providerConfig: this.serializeProviderConfig(args.provider),
      accountEmail: args.accountEmail,
    });
  }

  // --------------------------------------------------------------------------
  // Admin queries
  // --------------------------------------------------------------------------

  /**
   * List all connections across all users, with optional provider filter.
   */
  async listAllConnections(ctx: RunQueryCtx, args?: { provider?: string }) {
    return await ctx.runQuery(this.component.public.listAllConnections, {
      provider: args?.provider,
    });
  }

  /**
   * Paginated variant of listAllConnections. Prefer this when total token
   * counts may be large. Pass `paginationOpts` from `convex/server`'s
   * `paginationOptsValidator` or from `usePaginatedQuery` on the client.
   *
   * Does not support provider filter; filter on the returned page or call
   * listAllConnections with a provider for small admin queries.
   */
  async listAllConnectionsPaginated(
    ctx: RunQueryCtx,
    args: {
      paginationOpts: {
        numItems: number;
        cursor: string | null;
        endCursor?: string | null;
        maximumRowsRead?: number;
        maximumBytesRead?: number;
      };
    },
  ) {
    return await ctx.runQuery(this.component.public.listAllConnectionsPaginated, {
      paginationOpts: args.paginationOpts,
    });
  }

  /**
   * Per-provider aggregate stats.
   */
  async getProviderStats(ctx: RunQueryCtx) {
    const stats = await ctx.runQuery(this.component.public.getProviderStats, {});
    const statsMap = new Map(stats.map((stat) => [stat.provider, stat]));
    return Object.values(this.providers).map((provider) => {
      const stat = statsMap.get(provider.provider);
      return {
        provider: provider.provider,
        totalConnections: stat?.totalConnections ?? 0,
        expiredCount: stat?.expiredCount ?? 0,
        withRefreshToken: stat?.withRefreshToken ?? 0,
      };
    });
  }

  // --------------------------------------------------------------------------
  // Admin API (re-exportable Convex functions)
  // --------------------------------------------------------------------------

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
  adminApi(adminOptions: AdminApiOptions) {
    const { authorize: check } = adminOptions;
    const authorize = async (ctx: AdminAuthCtx, operation: AdminOperation): Promise<void> => {
      const allowed = await check(ctx, { operation });
      if (allowed === false) {
        throw new Error(`[OAuth] Unauthorized: admin operation "${operation}" was rejected`);
      }
    };
    const component = this.component;
    const providerConfigs = this.providers;

    return {
      listProviders: queryGeneric({
        args: {},
        handler: async (ctx: AdminQueryCtx) => {
          await authorize(ctx, "listProviders");
          return Object.values(providerConfigs).map((provider) => {
            const missing = collectMissingEnvVars(provider);
            return {
              provider: provider.provider,
              authorizationEndpoint: provider.authorizationEndpoint,
              tokenEndpoint: provider.tokenEndpoint,
              refreshEndpoint: provider.refreshEndpoint,
              revokeEndpoint: provider.revokeEndpoint,
              defaultScopes: provider.defaultScopes,
              usePKCE: provider.usePKCE,
              missingEnvVars: missing.length > 0 ? missing : undefined,
            };
          });
        },
      }),

      getProvider: queryGeneric({
        args: { provider: v.string() },
        handler: async (ctx: AdminQueryCtx, args: { provider: string }) => {
          await authorize(ctx, "getProvider");
          const provider = getProviderConfig(providerConfigs, args.provider);
          if (!provider) {
            return null;
          }
          const missing = collectMissingEnvVars(provider);
          return {
            provider: provider.provider,
            clientId: provider.clientId,
            clientSecret: maskSecret(provider.clientSecret),
            authorizationEndpoint: provider.authorizationEndpoint,
            tokenEndpoint: provider.tokenEndpoint,
            refreshEndpoint: provider.refreshEndpoint,
            revokeEndpoint: provider.revokeEndpoint,
            userInfoEndpoint: provider.userInfoEndpoint,
            defaultScopes: provider.defaultScopes,
            usePKCE: provider.usePKCE,
            missingEnvVars: missing.length > 0 ? missing : undefined,
          };
        },
      }),

      listAllConnections: queryGeneric({
        args: { provider: v.optional(v.string()) },
        handler: async (ctx: AdminQueryCtx, args: { provider?: string }) => {
          await authorize(ctx, "listAllConnections");
          return await ctx.runQuery(component.public.listAllConnections, {
            provider: args.provider,
          });
        },
      }),

      listAllConnectionsPaginated: queryGeneric({
        args: {
          paginationOpts: v.object({
            numItems: v.number(),
            cursor: v.union(v.string(), v.null()),
            endCursor: v.optional(v.union(v.string(), v.null())),
            id: v.optional(v.number()),
            maximumRowsRead: v.optional(v.number()),
            maximumBytesRead: v.optional(v.number()),
          }),
        },
        handler: async (
          ctx: AdminQueryCtx,
          args: {
            paginationOpts: {
              numItems: number;
              cursor: string | null;
              endCursor?: string | null;
              maximumRowsRead?: number;
              maximumBytesRead?: number;
            };
          },
        ) => {
          await authorize(ctx, "listAllConnectionsPaginated");
          return await ctx.runQuery(component.public.listAllConnectionsPaginated, {
            paginationOpts: args.paginationOpts,
          });
        },
      }),

      getProviderStats: queryGeneric({
        args: {},
        handler: async (ctx: AdminQueryCtx) => {
          await authorize(ctx, "getProviderStats");
          const stats = await ctx.runQuery(component.public.getProviderStats, {});
          const statsMap = new Map(stats.map((stat) => [stat.provider, stat]));
          return Object.values(providerConfigs).map((provider) => {
            const stat = statsMap.get(provider.provider);
            return {
              provider: provider.provider,
              totalConnections: stat?.totalConnections ?? 0,
              expiredCount: stat?.expiredCount ?? 0,
              withRefreshToken: stat?.withRefreshToken ?? 0,
            };
          });
        },
      }),

      getTokenInfo: queryGeneric({
        args: {
          userId: v.string(),
          provider: v.string(),
          accountEmail: v.optional(v.string()),
        },
        handler: async (
          ctx: AdminQueryCtx,
          args: { userId: string; provider: string; accountEmail?: string },
        ) => {
          await authorize(ctx, "getTokenInfo");
          return await ctx.runQuery(component.public.getTokenInfo, args);
        },
      }),

      registerProvider: mutationGeneric({
        // Intentionally permissive: the handler always throws with a
        // "config-managed" message. Older admin panels call this with the
        // full provider config shape, so we accept any arg bag to let the
        // clean error surface rather than replacing it with a less helpful
        // arg-validation error.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        args: {} as any,
        handler: async (ctx: AdminMutationCtx, args: { provider?: string }) => {
          await authorize(ctx, "registerProvider");
          throw new Error(
            `Provider "${args?.provider ?? "unknown"}" is config-managed. Update app config instead.`,
          );
        },
      }),

      removeProvider: mutationGeneric({
        args: { provider: v.string() },
        handler: async (ctx: AdminMutationCtx, args: { provider: string }) => {
          await authorize(ctx, "removeProvider");
          return await ctx.runMutation(component.public.removeProvider, args);
        },
      }),

      getAuthorizationUrl: mutationGeneric({
        args: {
          userId: v.string(),
          provider: v.string(),
          scopes: v.optional(v.array(v.string())),
          redirectUri: v.string(),
          metadata: v.optional(v.string()),
          extraParams: v.optional(v.string()),
        },
        handler: async (
          ctx: AdminMutationCtx,
          args: {
            userId: string;
            provider: string;
            scopes?: string[];
            redirectUri: string;
            metadata?: string;
            extraParams?: string;
          },
        ) => {
          await authorize(ctx, "getAuthorizationUrl");
          const providerConfig = getProviderConfig(providerConfigs, args.provider);
          if (!providerConfig) {
            throw new Error(`Provider "${args.provider}" is not defined in app config.`);
          }
          // Never let a caller choose where the authorization code is sent.
          const allowedRedirectUris = new Set([
            this.redirectUri,
            this.getRedirectUri(args.provider),
          ]);
          if (!allowedRedirectUris.has(args.redirectUri)) {
            throw new Error(
              `redirectUri "${args.redirectUri}" does not match this app's OAuth callback URL.`,
            );
          }
          return await ctx.runMutation(component.public.getAuthorizationUrl, {
            ...args,
            providerConfig: JSON.stringify(providerConfig),
          });
        },
      }),

      deleteConnection: mutationGeneric({
        args: {
          userId: v.string(),
          provider: v.string(),
          accountEmail: v.optional(v.string()),
        },
        handler: async (
          ctx: AdminMutationCtx,
          args: { userId: string; provider: string; accountEmail?: string },
        ) => {
          await authorize(ctx, "deleteConnection");
          return await ctx.runMutation(component.public.deleteConnection, args);
        },
      }),

      revokeAndDeleteConnection: actionGeneric({
        args: {
          userId: v.string(),
          provider: v.string(),
          accountEmail: v.optional(v.string()),
        },
        handler: async (
          ctx: AdminActionCtx,
          args: { userId: string; provider: string; accountEmail?: string },
        ) => {
          await authorize(ctx, "revokeAndDeleteConnection");
          const providerConfig = getProviderConfig(providerConfigs, args.provider);
          if (!providerConfig) {
            throw new Error(`Provider "${args.provider}" is not defined in app config.`);
          }
          return await ctx.runAction(component.public.revokeAndDeleteConnection, {
            ...args,
            providerConfig: JSON.stringify(providerConfig),
          });
        },
      }),

      cleanupExpiredStates: mutationGeneric({
        args: {},
        handler: async (ctx: AdminMutationCtx) => {
          await authorize(ctx, "cleanupExpiredStates");
          return await ctx.runMutation(component.public.cleanupExpiredStates, {});
        },
      }),

      checkProviderHealth: actionGeneric({
        args: { provider: v.optional(v.string()) },
        handler: async (ctx: AdminActionCtx, args: { provider?: string }) => {
          await authorize(ctx, "checkProviderHealth");
          return await ctx.runAction(component.public.checkProviderHealth, {
            provider: args.provider,
            providerConfigs: JSON.stringify(providerConfigs),
          });
        },
      }),

      refreshToken: actionGeneric({
        args: {
          userId: v.string(),
          provider: v.string(),
          accountEmail: v.optional(v.string()),
        },
        handler: async (
          ctx: AdminActionCtx,
          args: { userId: string; provider: string; accountEmail?: string },
        ) => {
          await authorize(ctx, "refreshToken");
          const providerConfig = getProviderConfig(providerConfigs, args.provider);
          if (!providerConfig) {
            throw new Error(`Provider "${args.provider}" is not defined in app config.`);
          }
          return await ctx.runAction(component.public.getValidToken, {
            ...args,
            providerConfig: JSON.stringify(providerConfig),
          });
        },
      }),

      testProviderApi: actionGeneric({
        args: {
          userId: v.string(),
          provider: v.string(),
          test: v.string(),
          testConfig: v.optional(
            v.object({
              method: v.string(),
              url: v.string(),
              bodyTemplate: v.optional(v.string()),
              bodyTransform: v.optional(v.string()),
              extraHeaders: v.optional(v.record(v.string(), v.string())),
              fieldValues: v.optional(v.record(v.string(), v.string())),
            }),
          ),
        },
        handler: async (
          ctx: AdminActionCtx,
          args: {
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
          },
        ) => {
          await authorize(ctx, "testProviderApi");
          const providerConfig = getProviderConfig(providerConfigs, args.provider);
          if (!providerConfig) {
            throw new Error(`Provider "${args.provider}" is not defined in app config.`);
          }
          return await ctx.runAction(component.public.testProviderApi, {
            ...args,
            providerConfig: JSON.stringify(providerConfig),
          });
        },
      }),
    };
  }

  // --------------------------------------------------------------------------
  // Webhook support
  // --------------------------------------------------------------------------

  async updateWebhookInfo(
    ctx: RunMutationCtx,
    args: {
      userId: string;
      provider: string;
      webhookChannelId: string;
      webhookExpiration: number;
      accountEmail?: string;
    },
  ) {
    await ctx.runMutation(this.component.public.updateWebhookInfo, args);
  }

  /**
   * Persist an opaque incremental-sync cursor for a connection (Gmail's
   * historyId, Calendar's syncToken, ...). The component never interprets
   * this value; it's stored and handed back via getTokenByWebhookChannel /
   * getTokenInfo so a webhook handler can resume from the last position.
   *
   * Pass `accountEmail` when the user has multiple accounts connected for
   * this provider.
   */
  async updateWebhookCursor(
    ctx: RunMutationCtx,
    args: {
      userId: string;
      provider: string;
      webhookCursor: string;
      accountEmail?: string;
    },
  ) {
    await ctx.runMutation(this.component.public.updateWebhookCursor, args);
  }

  async getTokenByWebhookChannel(ctx: RunQueryCtx, args: { webhookChannelId: string }) {
    return await ctx.runQuery(this.component.public.getTokenByWebhookChannel, args);
  }

  // --------------------------------------------------------------------------
  // Health check
  // --------------------------------------------------------------------------

  /**
   * Validate the health of one or all registered OAuth providers.
   *
   * Checks configuration completeness, endpoint reachability, and
   * credential presence. Safe to run on a cron -- it only makes
   * lightweight probe requests and never sends real credentials.
   *
   * Pass `provider` to check a single provider, or omit it to check all.
   */
  async checkProviderHealth(ctx: RunActionCtx, args?: { provider?: string }) {
    return await ctx.runAction(this.component.public.checkProviderHealth, {
      provider: args?.provider,
      providerConfigs: this.serializeProviderConfigs(),
    });
  }

  // --------------------------------------------------------------------------
  // HTTP route registration
  // --------------------------------------------------------------------------

  /**
   * Register the OAuth callback HTTP route.
   *
   * This is the endpoint that the OAuth provider redirects the user to
   * after authorization. It exchanges the code for tokens, stores them,
   * and redirects the user back to your app.
   */
  registerRoutes(http: HttpRouter, routeOptions?: { path?: string; method?: "GET" | "POST" }) {
    const path = routeOptions?.path ?? this.callbackPath;
    const method = routeOptions?.method ?? "GET";

    http.route({
      path,
      method,
      handler: httpActionGeneric(async (ctx, request) => {
        return await this.handleOAuthCallback(ctx, request);
      }),
    });
  }

  /**
   * Register a per-provider callback route at /oauth/{provider}/callback.
   * Uses the same handleOAuthCallback handler as registerRoutes.
   */
  registerProviderRoute(
    http: HttpRouter,
    provider: string,
    routeOptions?: { method?: "GET" | "POST" },
  ) {
    const path = `/oauth/${provider}/callback`;
    const method = routeOptions?.method ?? "GET";

    http.route({
      path,
      method,
      handler: httpActionGeneric(async (ctx, request) => {
        return await this.handleOAuthCallback(ctx, request);
      }),
    });
  }

  /**
   * Register per-provider callback routes for multiple providers.
   * Convenience wrapper around registerProviderRoute.
   */
  registerAllProviderRoutes(
    http: HttpRouter,
    providers: string[],
    routeOptions?: { method?: "GET" | "POST" },
  ) {
    for (const provider of providers) {
      this.registerProviderRoute(http, provider, routeOptions);
    }
  }

  /**
   * Handle the OAuth callback directly if you need more control
   * than registerRoutes provides.
   */
  async handleOAuthCallback(ctx: HttpActionCtx, request: Request): Promise<Response> {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const stateParam = url.searchParams.get("state");
    const error = url.searchParams.get("error");
    const errorDescription = url.searchParams.get("error_description");

    if (error) {
      console.error(`[OAuth] Provider returned error: ${error} - ${errorDescription}`);
      return new Response(
        JSON.stringify({
          error: "authorization_failed",
          message: errorDescription ?? error,
          code: "CALLBACK_PROVIDER_ERROR",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    if (!code || !stateParam) {
      const missing = [!code && "code", !stateParam && "state"].filter(Boolean);
      console.error(`[OAuth] Callback missing required parameters: ${missing.join(", ")}`);
      return new Response(
        JSON.stringify({
          error: "missing_params",
          message: `Missing required callback parameters: ${missing.join(", ")}`,
          code: "CALLBACK_MISSING_PARAMS",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // Optional rate-limit gate before the token exchange.
    if (this.options.rateLimit) {
      const allowed = await this.options.rateLimit.check(ctx, {
        operation: "callback",
      });
      if (!allowed) {
        console.warn(`[OAuth] Callback rejected by rate limiter`);
        return new Response(
          JSON.stringify({
            error: "rate_limited",
            message: "OAuth callback rejected by rate limiter",
            code: "RATE_LIMITED",
          }),
          { status: 429, headers: { "Content-Type": "application/json" } },
        );
      }
    }

    // Exchange the code for tokens (this action handles everything)
    const result = await ctx.runAction(this.component.public.exchangeCodeForTokens, {
      code,
      state: stateParam,
    });

    if (!result.success) {
      console.error(`[OAuth] Token exchange failed: ${result.errorCode} - ${result.error}`);
      return new Response(
        JSON.stringify({
          error: result.errorCode,
          message: result.error,
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }

    // Redirect back to the app
    const redirectUrl =
      this.options.afterCallbackRedirectUrl?.replace("{provider}", result.provider ?? "") ??
      this.options.siteUrl;

    return Response.redirect(redirectUrl, 302);
  }

  /**
   * Register a webhook receiver HTTP route.
   */
  registerWebhookRoute(
    http: HttpRouter,
    handler: WebhookHandler,
    routeOptions?: { path?: string },
  ) {
    const path = routeOptions?.path ?? "/oauth/webhook";

    http.route({
      path,
      method: "POST",
      handler: httpActionGeneric(async (ctx, request) => {
        return await handler(ctx, request, this);
      }),
    });
  }
}

// ============================================================================
// Types
// ============================================================================

type HttpRouter = {
  route: (opts: {
    path: string;
    method: RoutableMethod;
    handler: ReturnType<typeof httpActionGeneric>;
  }) => void;
};

type HttpActionCtx = RunActionCtx;

export type WebhookHandler = (
  ctx: HttpActionCtx,
  request: Request,
  client: OAuthClient,
) => Promise<Response>;
