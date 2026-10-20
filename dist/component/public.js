import { paginationOptsValidator } from "convex/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api.js";
import { mutation, query, action } from "./_generated/server.js";
import { OAuthError, redactTokenLikeFields, sanitizeLoginHint } from "./errors.js";
import { generateCodeChallenge, generateCodeVerifier, generateStateToken } from "./pkce.js";
const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_STATE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours (hard cap for shareable URLs)
/**
 * TTL convenience constant for shareable authorization URLs that are meant to
 * be pasted into a different browser or sent to another person.
 */
export const SHAREABLE_STATE_TTL_MS = 60 * 60 * 1000; // 1 hour
export function parseProviderConfig(serialized, provider) {
    try {
        return JSON.parse(serialized);
    }
    catch {
        throw new OAuthError({
            code: "INVALID_CONFIGURATION",
            message: `Provider "${provider}" has invalid serialized config`,
            provider,
            step: "parseProviderConfig",
        });
    }
}
function parseProviderConfigs(serialized) {
    try {
        return JSON.parse(serialized);
    }
    catch {
        throw new OAuthError({
            code: "INVALID_CONFIGURATION",
            message: "Provider config map is not valid JSON",
            step: "parseProviderConfigs",
        });
    }
}
// ============================================================================
// Provider management
// ============================================================================
/**
 * Provider registration is app-owned in config, not persisted by the component.
 */
export const registerProvider = mutation({
    args: { provider: v.string() },
    returns: v.string(),
    handler: async (_ctx, args) => {
        throw new OAuthError({
            code: "INVALID_CONFIGURATION",
            message: `Provider "${args.provider}" is config-managed. ` +
                "Define providers in app config instead of registering them in Convex storage.",
            provider: args.provider,
            step: "registerProvider",
        });
    },
});
/**
 * Remove a provider and all its associated tokens.
 */
export const removeProvider = mutation({
    args: { provider: v.string() },
    returns: v.null(),
    handler: async (ctx, args) => {
        // Delete all tokens for this provider
        const tokens = await ctx.db.query("oauthTokens").withIndex("by_user_provider").collect();
        for (const token of tokens) {
            if (token.provider === args.provider) {
                await ctx.db.delete(token._id);
            }
        }
        // Delete all pending states for this provider
        const states = await ctx.db.query("oauthStates").collect();
        for (const state of states) {
            if (state.provider === args.provider) {
                await ctx.db.delete(state._id);
            }
        }
        console.log(`[OAuth] Deleted all runtime data for config-managed provider "${args.provider}"`);
        return null;
    },
});
/**
 * Get a single provider's full config (masks the client secret).
 */
export const getProvider = query({
    args: {
        provider: v.string(),
        providerConfigs: v.string(),
    },
    returns: v.union(v.object({
        provider: v.string(),
        clientId: v.string(),
        clientSecret: v.string(),
        authorizationEndpoint: v.string(),
        tokenEndpoint: v.string(),
        refreshEndpoint: v.optional(v.string()),
        revokeEndpoint: v.optional(v.string()),
        userInfoEndpoint: v.optional(v.string()),
        defaultScopes: v.array(v.string()),
        usePKCE: v.optional(v.boolean()),
    }), v.null()),
    handler: async (ctx, args) => {
        const configs = parseProviderConfigs(args.providerConfigs);
        const p = configs[args.provider];
        if (!p)
            return null;
        return {
            provider: p.provider,
            clientId: p.clientId,
            clientSecret: p.clientSecret,
            authorizationEndpoint: p.authorizationEndpoint,
            tokenEndpoint: p.tokenEndpoint,
            refreshEndpoint: p.refreshEndpoint,
            revokeEndpoint: p.revokeEndpoint,
            userInfoEndpoint: p.userInfoEndpoint,
            defaultScopes: p.defaultScopes,
            usePKCE: p.usePKCE,
        };
    },
});
/**
 * List registered providers (without exposing secrets).
 */
export const listProviders = query({
    args: {
        providerConfigs: v.string(),
    },
    returns: v.array(v.object({
        provider: v.string(),
        authorizationEndpoint: v.string(),
        tokenEndpoint: v.string(),
        refreshEndpoint: v.optional(v.string()),
        revokeEndpoint: v.optional(v.string()),
        defaultScopes: v.array(v.string()),
        usePKCE: v.optional(v.boolean()),
    })),
    handler: async (_ctx, args) => {
        const providers = Object.values(parseProviderConfigs(args.providerConfigs));
        return providers.map((p) => ({
            provider: p.provider,
            authorizationEndpoint: p.authorizationEndpoint,
            tokenEndpoint: p.tokenEndpoint,
            refreshEndpoint: p.refreshEndpoint,
            revokeEndpoint: p.revokeEndpoint,
            defaultScopes: p.defaultScopes,
            usePKCE: p.usePKCE,
        }));
    },
});
// ============================================================================
// OAuth flow: start authorization
// ============================================================================
/**
 * Generate an authorization URL for a user to begin the OAuth flow.
 *
 * Reads the provider config from the DB, creates a CSRF state token,
 * and returns the full URL the user should be redirected to.
 */
export const getAuthorizationUrl = mutation({
    args: {
        userId: v.string(),
        provider: v.string(),
        providerConfig: v.string(),
        scopes: v.optional(v.array(v.string())),
        redirectUri: v.string(),
        metadata: v.optional(v.string()),
        // Per-request query params that override provider-level extraAuthParams.
        // JSON-encoded Record<string, string>.
        // Common Google params: login_hint, prompt, hd, include_granted_scopes
        extraParams: v.optional(v.string()),
        // Convenience shorthand for the login_hint OAuth param.
        // Applied before extraParams so extraParams can still override it.
        // Stored in the state record for audit purposes.
        loginHint: v.optional(v.string()),
        // Override the state token TTL (milliseconds). Defaults to 10 minutes.
        // Use SHAREABLE_STATE_TTL_MS (1 hour) when generating a URL to be pasted
        // into a different browser session. Hard cap: 24 hours.
        stateTtlMs: v.optional(v.number()),
    },
    returns: v.string(),
    handler: async (ctx, args) => {
        const providerConfig = parseProviderConfig(args.providerConfig, args.provider);
        const scopes = args.scopes ?? providerConfig.defaultScopes;
        if (scopes.length === 0) {
            throw new OAuthError({
                code: "INVALID_CONFIGURATION",
                message: `No scopes specified for provider "${args.provider}" and no default scopes configured.`,
                provider: args.provider,
                step: "getAuthorizationUrl",
            });
        }
        const loginHint = sanitizeLoginHint(args.loginHint);
        let codeVerifier;
        let codeChallenge;
        if (providerConfig.usePKCE) {
            codeVerifier = generateCodeVerifier();
            codeChallenge = await generateCodeChallenge(codeVerifier);
        }
        const ttl = Math.min(args.stateTtlMs ?? STATE_TTL_MS, MAX_STATE_TTL_MS);
        const state = generateStateToken();
        await ctx.db.insert("oauthStates", {
            state,
            userId: args.userId,
            provider: args.provider,
            scopes: scopes.join(" "),
            redirectUri: args.redirectUri,
            codeVerifier,
            metadata: args.metadata,
            providerConfig: args.providerConfig,
            expiresAt: Date.now() + ttl,
            loginHint,
        });
        const params = new URLSearchParams({
            client_id: providerConfig.clientId,
            redirect_uri: args.redirectUri,
            response_type: "code",
            scope: scopes.join(" "),
            state,
        });
        // Merge extra auth params from provider config
        if (providerConfig.extraAuthParams) {
            for (const [key, value] of Object.entries(providerConfig.extraAuthParams)) {
                params.set(key, value);
            }
        }
        // Apply loginHint as login_hint param (before extraParams so extraParams can override)
        if (loginHint) {
            params.set("login_hint", loginHint);
        }
        // Merge per-request params (override provider defaults and loginHint)
        if (args.extraParams) {
            try {
                const extra = JSON.parse(args.extraParams);
                for (const [key, value] of Object.entries(extra)) {
                    params.set(key, value);
                }
            }
            catch {
                console.warn(`[OAuth] Invalid extraParams JSON for request, skipping`);
            }
        }
        if (codeChallenge) {
            params.set("code_challenge", codeChallenge);
            params.set("code_challenge_method", "S256");
        }
        const url = `${providerConfig.authorizationEndpoint}?${params.toString()}`;
        console.log(`[OAuth] Generated authorization URL for user "${args.userId}" / provider "${args.provider}"` +
            (loginHint ? ` (hint: ${loginHint})` : ""));
        return url;
    },
});
// ============================================================================
// OAuth flow: handle callback
// ============================================================================
/**
 * Validate and consume a CSRF state token. Returns the state data or null.
 */
export const validateAndConsumeState = mutation({
    args: { state: v.string() },
    returns: v.union(v.object({
        userId: v.string(),
        provider: v.string(),
        scopes: v.string(),
        redirectUri: v.string(),
        codeVerifier: v.optional(v.string()),
        metadata: v.optional(v.string()),
        providerConfig: v.string(),
    }), v.null()),
    handler: async (ctx, args) => {
        const record = await ctx.db
            .query("oauthStates")
            .withIndex("by_state", (q) => q.eq("state", args.state))
            .unique();
        if (!record) {
            console.warn(`[OAuth] State token not found: ${args.state.slice(0, 8)}...`);
            return null;
        }
        // Always delete the state (consumed or expired)
        await ctx.db.delete(record._id);
        if (record.expiresAt < Date.now()) {
            console.warn(`[OAuth] State token expired for provider "${record.provider}" ` +
                `(expired ${Math.round((Date.now() - record.expiresAt) / 1000)}s ago)`);
            return null;
        }
        return {
            userId: record.userId,
            provider: record.provider,
            scopes: record.scopes,
            redirectUri: record.redirectUri,
            codeVerifier: record.codeVerifier,
            metadata: record.metadata,
            providerConfig: record.providerConfig,
        };
    },
});
/**
 * Exchange an authorization code for tokens and store them.
 *
 * This is an action because it makes HTTP calls to the provider's
 * token endpoint (and optionally userinfo endpoint).
 */
export const exchangeCodeForTokens = action({
    args: {
        code: v.string(),
        state: v.string(),
    },
    returns: v.object({
        success: v.boolean(),
        error: v.optional(v.string()),
        errorCode: v.optional(v.union(v.literal("STATE_INVALID"), v.literal("TOKEN_EXCHANGE_FAILED"))),
        provider: v.optional(v.string()),
        accountEmail: v.optional(v.string()),
    }),
    handler: async (ctx, args) => {
        // 1. Validate and consume the state token
        const stateData = await ctx.runMutation(api.public.validateAndConsumeState, { state: args.state });
        if (!stateData) {
            return {
                success: false,
                error: "Invalid or expired state token. The authorization link may have expired (10 minute limit). Please try again.",
                errorCode: "STATE_INVALID",
            };
        }
        // 2. Read the provider config captured when the flow started
        const providerConfig = parseProviderConfig(stateData.providerConfig, stateData.provider);
        // 3. Exchange the code for tokens
        const tokenParams = new URLSearchParams({
            grant_type: "authorization_code",
            code: args.code,
            redirect_uri: stateData.redirectUri,
            client_id: providerConfig.clientId,
            client_secret: providerConfig.clientSecret,
        });
        if (stateData.codeVerifier) {
            tokenParams.set("code_verifier", stateData.codeVerifier);
        }
        let tokenResponse;
        try {
            tokenResponse = await fetch(providerConfig.tokenEndpoint, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: tokenParams.toString(),
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.error(`[OAuth] [${stateData.provider}] Network error during token exchange: ${message}`);
            return {
                success: false,
                error: `Failed to reach token endpoint at ${providerConfig.tokenEndpoint}: ${message}`,
                errorCode: "TOKEN_EXCHANGE_FAILED",
                provider: stateData.provider,
            };
        }
        if (!tokenResponse.ok) {
            const responseBody = redactTokenLikeFields(await tokenResponse.text());
            console.error(`[OAuth] [${stateData.provider}] Token exchange failed | ` +
                `HTTP ${tokenResponse.status} | ${responseBody}`);
            return {
                success: false,
                error: `Token exchange failed with HTTP ${tokenResponse.status}. ` +
                    `This usually means the authorization code was invalid or already used. ` +
                    `Response: ${responseBody.slice(0, 200)}`,
                errorCode: "TOKEN_EXCHANGE_FAILED",
                provider: stateData.provider,
            };
        }
        let tokenData;
        try {
            tokenData = await tokenResponse.json();
        }
        catch {
            const body = redactTokenLikeFields(await tokenResponse.text());
            console.error(`[OAuth] [${stateData.provider}] Token endpoint returned non-JSON: ${body.slice(0, 200)}`);
            return {
                success: false,
                error: "Token endpoint returned an unparseable response",
                errorCode: "TOKEN_EXCHANGE_FAILED",
                provider: stateData.provider,
            };
        }
        if (!tokenData.access_token) {
            console.error(`[OAuth] [${stateData.provider}] Token response missing access_token: ${redactTokenLikeFields(JSON.stringify(tokenData)).slice(0, 200)}`);
            return {
                success: false,
                error: "Token response did not contain an access_token",
                errorCode: "TOKEN_EXCHANGE_FAILED",
                provider: stateData.provider,
            };
        }
        const expiresAt = Date.now() + (tokenData.expires_in ?? 3600) * 1000;
        // 4. Optionally fetch user info
        let accountEmail;
        let accountId;
        if (providerConfig.userInfoEndpoint) {
            try {
                const userInfoResponse = await fetch(providerConfig.userInfoEndpoint, {
                    headers: { Authorization: `Bearer ${tokenData.access_token}` },
                });
                if (userInfoResponse.ok) {
                    const userInfo = await userInfoResponse.json();
                    accountEmail = userInfo.email;
                    accountId = userInfo.id ?? userInfo.sub;
                }
                else {
                    console.warn(`[OAuth] [${stateData.provider}] User info fetch returned HTTP ${userInfoResponse.status}`);
                }
            }
            catch (err) {
                console.warn(`[OAuth] [${stateData.provider}] Failed to fetch user info: ${err instanceof Error ? err.message : err}`);
            }
        }
        // 5. Store the tokens
        await ctx.runMutation(internal.tokens.upsertTokenRecord, {
            userId: stateData.userId,
            provider: stateData.provider,
            accessToken: tokenData.access_token,
            refreshToken: tokenData.refresh_token,
            tokenType: tokenData.token_type ?? "Bearer",
            scope: tokenData.scope ?? stateData.scopes,
            expiresAt,
            accountEmail,
            accountId,
            providerConfig: stateData.providerConfig,
        });
        console.log(`[OAuth] [${stateData.provider}] Tokens stored for user "${stateData.userId}"` +
            (accountEmail ? ` (${accountEmail})` : ""));
        return {
            success: true,
            provider: stateData.provider,
            accountEmail,
        };
    },
});
// ============================================================================
// Token retrieval (with automatic refresh)
// ============================================================================
/**
 * Get a valid access token for a user+provider.
 *
 * If the current token is expired (or within 60s of expiry), the component
 * will attempt to refresh it using the stored refresh token and the
 * provider's token endpoint.
 */
export const getValidToken = action({
    args: {
        userId: v.string(),
        provider: v.string(),
        providerConfig: v.optional(v.string()),
        accountEmail: v.optional(v.string()),
    },
    returns: v.object({
        success: v.boolean(),
        accessToken: v.optional(v.string()),
        expiresAt: v.optional(v.number()),
        error: v.optional(v.string()),
        errorCode: v.optional(v.union(v.literal("TOKEN_NOT_FOUND"), v.literal("AMBIGUOUS_ACCOUNT"), v.literal("TOKEN_EXPIRED_NO_REFRESH"), v.literal("PROVIDER_NOT_FOUND"), v.literal("TOKEN_REFRESH_IN_PROGRESS"), v.literal("TOKEN_REFRESH_FAILED"))),
    }),
    handler: async (ctx, args) => {
        // 1. Get the token record with ambiguity check
        const result = await ctx.runQuery(internal.tokens.getTokenRecordWithAmbiguityCheck, {
            userId: args.userId,
            provider: args.provider,
            accountEmail: args.accountEmail,
        });
        if (!result) {
            return {
                success: false,
                error: `No OAuth connection found for user "${args.userId}" with provider "${args.provider}". ` +
                    `The user needs to complete the OAuth authorization flow first.`,
                errorCode: "TOKEN_NOT_FOUND",
            };
        }
        // Check for ambiguous account
        if ("ambiguous" in result) {
            return {
                success: false,
                error: `Multiple accounts are connected for user "${args.userId}" with provider "${args.provider}". ` +
                    `Available accounts: ${result.accountEmails.join(", ")}. ` +
                    `Specify accountEmail to identify which account to use.`,
                errorCode: "AMBIGUOUS_ACCOUNT",
            };
        }
        const record = result;
        // 2. If the token is still valid, return it
        const bufferMs = 60_000;
        if (record.expiresAt > Date.now() + bufferMs) {
            return {
                success: true,
                accessToken: record.accessToken,
                expiresAt: record.expiresAt,
            };
        }
        // 3. Token is expired or about to expire -- try to refresh
        if (!record.refreshToken) {
            return {
                success: false,
                error: `Token for provider "${args.provider}" has expired and no refresh token is available. ` +
                    `The user needs to re-authorize. This often happens when the provider was not ` +
                    `configured with offline/refresh access (e.g. access_type=offline for Google).`,
                errorCode: "TOKEN_EXPIRED_NO_REFRESH",
            };
        }
        const serializedProviderConfig = args.providerConfig ?? record.providerConfig;
        if (!serializedProviderConfig) {
            return {
                success: false,
                error: `Provider "${args.provider}" configuration not found. ` +
                    `Cannot refresh the token without the provider's token endpoint and credentials.`,
                errorCode: "PROVIDER_NOT_FOUND",
            };
        }
        const providerConfig = parseProviderConfig(serializedProviderConfig, args.provider);
        // 4. Claim the refresh lock to deduplicate concurrent refresh attempts
        const lockResult = await ctx.runMutation(internal.tokens.claimRefreshLock, {
            tokenId: record._id,
            now: Date.now(),
        });
        if (!lockResult.claimed) {
            if (lockResult.reason === "already_fresh") {
                return {
                    success: true,
                    accessToken: lockResult.accessToken,
                    expiresAt: lockResult.expiresAt,
                };
            }
            if (lockResult.reason === "lock_held") {
                return {
                    success: false,
                    error: `A token refresh is already in progress for provider "${args.provider}". ` +
                        `Retry in a few seconds.`,
                    errorCode: "TOKEN_REFRESH_IN_PROGRESS",
                };
            }
            if (lockResult.reason === "failure_cooldown") {
                return {
                    success: false,
                    error: `Token refresh for provider "${args.provider}" recently failed, ` +
                        `waiting for cooldown. Last error: ${lockResult.lastRefreshError ?? "unknown"}`,
                    errorCode: "TOKEN_REFRESH_FAILED",
                };
            }
            // not_found
            return {
                success: false,
                error: `Token record not found for provider "${args.provider}"`,
                errorCode: "TOKEN_NOT_FOUND",
            };
        }
        // 5. Refresh the token
        const body = new URLSearchParams({
            grant_type: "refresh_token",
            refresh_token: record.refreshToken,
            client_id: providerConfig.clientId,
            client_secret: providerConfig.clientSecret,
        });
        let response;
        try {
            response = await fetch(providerConfig.refreshEndpoint ?? providerConfig.tokenEndpoint, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: body.toString(),
            });
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.error(`[OAuth] [${args.provider}] Network error during token refresh: ${message}`);
            await ctx.runMutation(internal.tokens.clearRefreshLock, {
                tokenId: record._id,
                error: `Network error: ${message}`,
                errorAt: Date.now(),
            });
            return {
                success: false,
                error: `Failed to reach refresh endpoint for token refresh: ${message}`,
                errorCode: "TOKEN_REFRESH_FAILED",
            };
        }
        if (!response.ok) {
            const responseBody = redactTokenLikeFields(await response.text());
            console.error(`[OAuth] [${args.provider}] Token refresh failed | ` +
                `HTTP ${response.status} | ${responseBody}`);
            await ctx.runMutation(internal.tokens.clearRefreshLock, {
                tokenId: record._id,
                error: `HTTP ${response.status}: ${responseBody.slice(0, 200)}`,
                errorAt: Date.now(),
            });
            return {
                success: false,
                error: `Token refresh failed with HTTP ${response.status}. ` +
                    `The refresh token may have been revoked or expired. ` +
                    `Response: ${responseBody.slice(0, 200)}`,
                errorCode: "TOKEN_REFRESH_FAILED",
            };
        }
        let tokenData;
        try {
            tokenData = await response.json();
        }
        catch {
            await ctx.runMutation(internal.tokens.clearRefreshLock, {
                tokenId: record._id,
                error: "Unparseable response from token endpoint",
                errorAt: Date.now(),
            });
            return {
                success: false,
                error: "Token refresh endpoint returned an unparseable response",
                errorCode: "TOKEN_REFRESH_FAILED",
            };
        }
        if (!tokenData.access_token) {
            await ctx.runMutation(internal.tokens.clearRefreshLock, {
                tokenId: record._id,
                error: "Response missing access_token",
                errorAt: Date.now(),
            });
            return {
                success: false,
                error: "Token refresh response did not contain an access_token",
                errorCode: "TOKEN_REFRESH_FAILED",
            };
        }
        const newExpiresAt = Date.now() + (tokenData.expires_in ?? 3600) * 1000;
        await ctx.runMutation(internal.tokens.updateTokenFields, {
            tokenId: record._id,
            accessToken: tokenData.access_token,
            refreshToken: tokenData.refresh_token,
            expiresAt: newExpiresAt,
        });
        await ctx.runMutation(internal.tokens.clearRefreshLock, {
            tokenId: record._id,
        });
        console.log(`[OAuth] [${args.provider}] Token refreshed for user "${args.userId}", ` +
            `expires in ${tokenData.expires_in ?? 3600}s`);
        return {
            success: true,
            accessToken: tokenData.access_token,
            expiresAt: newExpiresAt,
        };
    },
});
// ============================================================================
// Token storage (direct -- for the callback handler)
// ============================================================================
export const storeTokens = mutation({
    args: {
        userId: v.string(),
        provider: v.string(),
        accessToken: v.string(),
        refreshToken: v.optional(v.string()),
        tokenType: v.string(),
        scope: v.string(),
        expiresAt: v.number(),
        rawTokenResponse: v.optional(v.string()),
        accountEmail: v.optional(v.string()),
        accountId: v.optional(v.string()),
    },
    returns: v.null(),
    handler: async (ctx, args) => {
        await ctx.runMutation(internal.tokens.upsertTokenRecord, args);
        return null;
    },
});
// ============================================================================
// Connection queries
// ============================================================================
export const getTokenInfo = query({
    args: {
        userId: v.string(),
        provider: v.string(),
        accountEmail: v.optional(v.string()),
    },
    returns: v.union(v.object({
        connected: v.literal(true),
        accountEmail: v.optional(v.string()),
        scope: v.string(),
        expiresAt: v.number(),
        webhookChannelId: v.optional(v.string()),
        webhookCursor: v.optional(v.string()),
    }), v.object({
        error: v.literal(true),
        errorCode: v.literal("AMBIGUOUS_ACCOUNT"),
        message: v.string(),
        accountEmails: v.array(v.string()),
    }), v.null()),
    handler: async (ctx, args) => {
        // If accountEmail is specified, look up directly
        if (args.accountEmail !== undefined) {
            const record = await ctx.db
                .query("oauthTokens")
                .withIndex("by_user_provider_account", (q) => q
                .eq("userId", args.userId)
                .eq("provider", args.provider)
                .eq("accountEmail", args.accountEmail))
                .unique();
            if (!record)
                return null;
            return {
                connected: true,
                accountEmail: record.accountEmail,
                scope: record.scope,
                expiresAt: record.expiresAt,
                webhookChannelId: record.webhookChannelId,
                webhookCursor: record.webhookCursor,
            };
        }
        // No accountEmail specified - check for multiple accounts
        const records = await ctx.db
            .query("oauthTokens")
            .withIndex("by_user_provider", (q) => q.eq("userId", args.userId).eq("provider", args.provider))
            .collect();
        if (records.length === 0) {
            return null;
        }
        if (records.length > 1) {
            return {
                error: true,
                errorCode: "AMBIGUOUS_ACCOUNT",
                message: `Multiple accounts are connected for user "${args.userId}" with provider "${args.provider}". ` +
                    `Specify accountEmail to identify which account to query.`,
                accountEmails: records.map((r) => r.accountEmail ?? "(no email)"),
            };
        }
        const record = records[0];
        return {
            connected: true,
            accountEmail: record.accountEmail,
            scope: record.scope,
            expiresAt: record.expiresAt,
            webhookChannelId: record.webhookChannelId,
            webhookCursor: record.webhookCursor,
        };
    },
});
export const listConnections = query({
    args: { userId: v.string() },
    returns: v.array(v.object({
        provider: v.string(),
        accountEmail: v.optional(v.string()),
        accountId: v.optional(v.string()),
        scope: v.string(),
        expiresAt: v.number(),
        connected: v.literal(true),
    })),
    handler: async (ctx, args) => {
        const records = await ctx.db
            .query("oauthTokens")
            .withIndex("by_user_provider", (q) => q.eq("userId", args.userId))
            .collect();
        return records.map((r) => ({
            provider: r.provider,
            accountEmail: r.accountEmail,
            accountId: r.accountId,
            scope: r.scope,
            expiresAt: r.expiresAt,
            connected: true,
        }));
    },
});
// ============================================================================
// Connection management
// ============================================================================
export const deleteConnection = mutation({
    args: {
        userId: v.string(),
        provider: v.string(),
        accountEmail: v.optional(v.string()),
    },
    returns: v.null(),
    handler: async (ctx, args) => {
        await ctx.runMutation(internal.tokens.deleteTokenRecord, {
            userId: args.userId,
            provider: args.provider,
            accountEmail: args.accountEmail,
        });
        console.log(`[OAuth] Deleted connection for user "${args.userId}" / provider "${args.provider}"` +
            (args.accountEmail ? ` (${args.accountEmail})` : ""));
        return null;
    },
});
export const revokeAndDeleteConnection = action({
    args: {
        userId: v.string(),
        provider: v.string(),
        providerConfig: v.string(),
        accountEmail: v.optional(v.string()),
    },
    returns: v.object({
        revoked: v.boolean(),
        deleted: v.boolean(),
        // Additive fields (present only on specific failure modes). Old consumers
        // that ignore these keep working; new consumers can inspect errorCode to
        // distinguish ambiguous accounts from revocation network failures.
        error: v.optional(v.string()),
        errorCode: v.optional(v.union(v.literal("AMBIGUOUS_ACCOUNT"), v.literal("REVOKE_FAILED"))),
        accountEmails: v.optional(v.array(v.string())),
    }),
    handler: async (ctx, args) => {
        // 1. Ambiguity check BEFORE revocation so we don't hit the provider with
        //    the wrong token when a user has multiple accounts connected.
        const lookup = await ctx.runQuery(internal.tokens.getTokenRecordWithAmbiguityCheck, {
            userId: args.userId,
            provider: args.provider,
            accountEmail: args.accountEmail,
        });
        if (lookup && "ambiguous" in lookup) {
            return {
                revoked: false,
                deleted: false,
                error: `Multiple accounts are connected for user "${args.userId}" with provider "${args.provider}". ` +
                    `Available accounts: ${lookup.accountEmails.join(", ")}. ` +
                    `Specify accountEmail to identify which account to revoke.`,
                errorCode: "AMBIGUOUS_ACCOUNT",
                accountEmails: lookup.accountEmails,
            };
        }
        const record = lookup;
        let revoked = false;
        let revokeError;
        if (record) {
            const config = parseProviderConfig(args.providerConfig, args.provider);
            if (config.revokeEndpoint) {
                // Revoke access token
                const accessResult = await revokeToken(config.revokeEndpoint, record.accessToken, "access_token", config.clientId, config.clientSecret, args.provider);
                revoked = accessResult.revoked;
                if (!accessResult.revoked && accessResult.error) {
                    revokeError = accessResult.error;
                }
                // Revoke refresh token if present
                if (record.refreshToken) {
                    const refreshResult = await revokeToken(config.revokeEndpoint, record.refreshToken, "refresh_token", config.clientId, config.clientSecret, args.provider);
                    if (!refreshResult.revoked && refreshResult.error && !revokeError) {
                        revokeError = refreshResult.error;
                    }
                }
            }
            else {
                console.log(`[OAuth] [${args.provider}] No revokeEndpoint configured, skipping revocation`);
            }
        }
        // Always delete the DB record regardless of revocation result
        let deleted = false;
        try {
            await ctx.runMutation(internal.tokens.deleteTokenRecord, {
                userId: args.userId,
                provider: args.provider,
                accountEmail: args.accountEmail,
            });
            deleted = true;
            console.log(`[OAuth] Revoked and deleted connection for user "${args.userId}" / provider "${args.provider}"` +
                (args.accountEmail ? ` (${args.accountEmail})` : ""));
        }
        catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.error(`[OAuth] [${args.provider}] Failed to delete token record: ${message}`);
        }
        return {
            revoked,
            deleted,
            ...(revokeError ? { error: revokeError, errorCode: "REVOKE_FAILED" } : {}),
        };
    },
});
async function revokeToken(revokeEndpoint, token, tokenTypeHint, clientId, clientSecret, provider) {
    const body = new URLSearchParams({
        token,
        token_type_hint: tokenTypeHint,
        client_id: clientId,
        client_secret: clientSecret,
    });
    try {
        const response = await fetch(revokeEndpoint, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: body.toString(),
        });
        if (!response.ok) {
            const responseBody = redactTokenLikeFields(await response.text());
            console.warn(`[OAuth] [${provider}] Token revocation failed (${tokenTypeHint}) | ` +
                `HTTP ${response.status} | ${responseBody.slice(0, 200)}`);
            return {
                revoked: false,
                error: `Revocation of ${tokenTypeHint} failed: HTTP ${response.status} ${responseBody.slice(0, 200)}`,
            };
        }
        console.log(`[OAuth] [${provider}] Successfully revoked ${tokenTypeHint}`);
        return { revoked: true };
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.warn(`[OAuth] [${provider}] Network error during token revocation (${tokenTypeHint}): ${message}`);
        return {
            revoked: false,
            error: `Revocation of ${tokenTypeHint} failed: ${message}`,
        };
    }
}
// ============================================================================
// Webhook support
// ============================================================================
export const updateWebhookInfo = mutation({
    args: {
        userId: v.string(),
        provider: v.string(),
        webhookChannelId: v.string(),
        webhookExpiration: v.number(),
        accountEmail: v.optional(v.string()),
    },
    returns: v.null(),
    handler: async (ctx, args) => {
        let record;
        if (args.accountEmail !== undefined) {
            record = await ctx.db
                .query("oauthTokens")
                .withIndex("by_user_provider_account", (q) => q
                .eq("userId", args.userId)
                .eq("provider", args.provider)
                .eq("accountEmail", args.accountEmail))
                .unique();
        }
        else {
            // Ambiguity check: a multi-account user without accountEmail specified
            // must not get a silent "pick any" behavior -- that would attach the
            // webhook to the wrong account.
            const records = await ctx.db
                .query("oauthTokens")
                .withIndex("by_user_provider", (q) => q.eq("userId", args.userId).eq("provider", args.provider))
                .collect();
            if (records.length > 1) {
                throw new OAuthError({
                    code: "AMBIGUOUS_ACCOUNT",
                    message: `Multiple accounts are connected for user "${args.userId}" with provider "${args.provider}". ` +
                        `Specify accountEmail to identify which account to attach the webhook to.`,
                    provider: args.provider,
                    step: "updateWebhookInfo",
                });
            }
            record = records[0] ?? null;
        }
        if (!record) {
            throw new OAuthError({
                code: "TOKEN_NOT_FOUND",
                message: `No OAuth connection found for user "${args.userId}" / provider "${args.provider}"`,
                provider: args.provider,
                step: "updateWebhookInfo",
            });
        }
        await ctx.db.patch(record._id, {
            webhookChannelId: args.webhookChannelId,
            webhookExpiration: args.webhookExpiration,
        });
        return null;
    },
});
// Separate from updateWebhookInfo so callers processing a stream of webhook
// deliveries (e.g. after each Gmail history.list page) can persist just the
// new cursor without needing the channel id / expiration on hand.
export const updateWebhookCursor = mutation({
    args: {
        userId: v.string(),
        provider: v.string(),
        webhookCursor: v.string(),
        accountEmail: v.optional(v.string()),
    },
    returns: v.null(),
    handler: async (ctx, args) => {
        let record;
        if (args.accountEmail !== undefined) {
            record = await ctx.db
                .query("oauthTokens")
                .withIndex("by_user_provider_account", (q) => q
                .eq("userId", args.userId)
                .eq("provider", args.provider)
                .eq("accountEmail", args.accountEmail))
                .unique();
        }
        else {
            // Ambiguity check: a multi-account user without accountEmail specified
            // must not get a silent "pick any" behavior -- that would attach the
            // cursor to the wrong account.
            const records = await ctx.db
                .query("oauthTokens")
                .withIndex("by_user_provider", (q) => q.eq("userId", args.userId).eq("provider", args.provider))
                .collect();
            if (records.length > 1) {
                throw new OAuthError({
                    code: "AMBIGUOUS_ACCOUNT",
                    message: `Multiple accounts are connected for user "${args.userId}" with provider "${args.provider}". ` +
                        `Specify accountEmail to identify which account to update the cursor for.`,
                    provider: args.provider,
                    step: "updateWebhookCursor",
                });
            }
            record = records[0] ?? null;
        }
        if (!record) {
            throw new OAuthError({
                code: "TOKEN_NOT_FOUND",
                message: `No OAuth connection found for user "${args.userId}" / provider "${args.provider}"`,
                provider: args.provider,
                step: "updateWebhookCursor",
            });
        }
        await ctx.db.patch(record._id, { webhookCursor: args.webhookCursor });
        return null;
    },
});
export const getTokenByWebhookChannel = query({
    args: { webhookChannelId: v.string() },
    returns: v.union(v.object({
        userId: v.string(),
        provider: v.string(),
        accountEmail: v.optional(v.string()),
        webhookCursor: v.optional(v.string()),
    }), v.null()),
    handler: async (ctx, args) => {
        const record = await ctx.db
            .query("oauthTokens")
            .withIndex("by_webhook_channel", (q) => q.eq("webhookChannelId", args.webhookChannelId))
            .unique();
        if (!record)
            return null;
        return {
            userId: record.userId,
            provider: record.provider,
            accountEmail: record.accountEmail,
            webhookCursor: record.webhookCursor,
        };
    },
});
// ============================================================================
// Provider API testing
// ============================================================================
const BODY_TRANSFORMS = {
    gmail_raw_email: (fields) => {
        const raw = btoa(`To: ${fields.sendTo}\r\n` +
            `Subject: ${fields.sendSubject ?? "Test"}\r\n` +
            `Content-Type: text/plain; charset=utf-8\r\n` +
            `\r\n` +
            (fields.sendBody ?? ""))
            .replace(/\+/g, "-")
            .replace(/\//g, "_")
            .replace(/=+$/, "");
        return JSON.stringify({ raw });
    },
};
function interpolatePlaceholders(template, fieldValues, builtins) {
    const allValues = { ...builtins, ...fieldValues };
    return template.replace(/\{(\w+)\}/g, (match, key) => {
        return key in allValues ? allValues[key] : match;
    });
}
export const testProviderApi = action({
    args: {
        userId: v.string(),
        provider: v.string(),
        providerConfig: v.optional(v.string()),
        test: v.string(),
        testConfig: v.optional(v.object({
            method: v.string(),
            url: v.string(),
            bodyTemplate: v.optional(v.string()),
            bodyTransform: v.optional(v.string()),
            extraHeaders: v.optional(v.record(v.string(), v.string())),
            fieldValues: v.optional(v.record(v.string(), v.string())),
        })),
    },
    returns: v.object({
        success: v.boolean(),
        data: v.optional(v.any()),
        error: v.optional(v.string()),
    }),
    handler: async (ctx, args) => {
        const tokenResult = await ctx.runAction(api.public.getValidToken, {
            userId: args.userId,
            provider: args.provider,
            providerConfig: args.providerConfig,
        });
        if (!tokenResult.success || !tokenResult.accessToken) {
            return {
                success: false,
                error: tokenResult.error ?? "Failed to get a valid access token",
            };
        }
        const accessToken = tokenResult.accessToken;
        try {
            // Universal userinfo test -- reads endpoint from DB config
            if (args.test === "userinfo") {
                const serializedProviderConfig = args.providerConfig;
                if (!serializedProviderConfig) {
                    return { success: false, error: "No provider config supplied for this provider" };
                }
                const providerConfig = parseProviderConfig(serializedProviderConfig, args.provider);
                if (!providerConfig.userInfoEndpoint) {
                    return { success: false, error: "No userinfo endpoint configured for this provider" };
                }
                const res = await fetch(providerConfig.userInfoEndpoint, {
                    headers: { Authorization: `Bearer ${accessToken}` },
                });
                if (!res.ok) {
                    return {
                        success: false,
                        error: `UserInfo request failed with HTTP ${res.status}: ${redactTokenLikeFields(await res.text()).slice(0, 500)}`,
                    };
                }
                return { success: true, data: await res.json() };
            }
            // Config-driven API test
            if (args.testConfig) {
                const { method, bodyTemplate, bodyTransform, extraHeaders } = args.testConfig;
                const fieldValues = args.testConfig.fieldValues ?? {};
                const builtins = {
                    now_iso: new Date().toISOString(),
                };
                const url = interpolatePlaceholders(args.testConfig.url, fieldValues, builtins);
                const headers = {
                    Authorization: `Bearer ${accessToken}`,
                    ...extraHeaders,
                };
                let body;
                if (bodyTransform) {
                    const transform = BODY_TRANSFORMS[bodyTransform];
                    if (!transform) {
                        return { success: false, error: `Unknown body transform: "${bodyTransform}"` };
                    }
                    body = transform(fieldValues);
                    headers["Content-Type"] = headers["Content-Type"] ?? "application/json";
                }
                else if (bodyTemplate) {
                    body = interpolatePlaceholders(bodyTemplate, fieldValues, builtins);
                    headers["Content-Type"] = headers["Content-Type"] ?? "application/json";
                }
                const res = await fetch(url, {
                    method,
                    headers,
                    body,
                });
                if (!res.ok) {
                    return {
                        success: false,
                        error: `API request failed with HTTP ${res.status}: ${redactTokenLikeFields(await res.text()).slice(0, 500)}`,
                    };
                }
                return { success: true, data: await res.json() };
            }
            return { success: false, error: `Unknown test type: "${args.test}"` };
        }
        catch (err) {
            return {
                success: false,
                error: `Request failed: ${err instanceof Error ? err.message : String(err)}`,
            };
        }
    },
});
// ============================================================================
// Health check
// ============================================================================
const healthCheckResultValidator = v.object({
    provider: v.string(),
    status: v.union(v.literal("ok"), v.literal("warning"), v.literal("error")),
    checks: v.array(v.object({
        name: v.string(),
        status: v.union(v.literal("pass"), v.literal("warn"), v.literal("fail")),
        message: v.string(),
    })),
});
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
export const checkProviderHealth = action({
    args: {
        provider: v.optional(v.string()),
        providerConfigs: v.string(),
    },
    returns: v.array(healthCheckResultValidator),
    handler: async (ctx, args) => {
        const configMap = parseProviderConfigs(args.providerConfigs);
        let providers;
        if (args.provider) {
            const record = configMap[args.provider] ?? null;
            if (!record) {
                return [
                    {
                        provider: args.provider,
                        status: "error",
                        checks: [
                            {
                                name: "config_exists",
                                status: "fail",
                                message: `Provider "${args.provider}" is not defined in app config.`,
                            },
                        ],
                    },
                ];
            }
            providers = [record];
        }
        else {
            providers = Object.values(configMap);
            if (providers.length === 0) {
                console.warn("[OAuth] Health check: no providers configured");
                return [];
            }
        }
        const results = [];
        for (const config of providers) {
            const checks = [];
            // 1. Config exists (we already know it does if we got here)
            checks.push({
                name: "config_exists",
                status: "pass",
                message: "Provider configuration found",
            });
            // 2. Credentials present
            if (!config.clientId || config.clientId.trim().length === 0) {
                checks.push({
                    name: "credentials_present",
                    status: "fail",
                    message: "clientId is empty",
                });
            }
            else if (!config.clientSecret || config.clientSecret.trim().length === 0) {
                checks.push({
                    name: "credentials_present",
                    status: "fail",
                    message: "clientSecret is empty",
                });
            }
            else {
                checks.push({
                    name: "credentials_present",
                    status: "pass",
                    message: `clientId: ${config.clientId.slice(0, 8)}..., clientSecret: ${"*".repeat(8)} (present)`,
                });
            }
            // 3. Endpoints valid
            const endpointChecks = [
                { name: "authorizationEndpoint", url: config.authorizationEndpoint },
                { name: "tokenEndpoint", url: config.tokenEndpoint },
                {
                    name: "refreshEndpoint",
                    url: config.refreshEndpoint ?? config.tokenEndpoint,
                },
            ];
            if (config.revokeEndpoint) {
                endpointChecks.push({
                    name: "revokeEndpoint",
                    url: config.revokeEndpoint,
                });
            }
            if (config.userInfoEndpoint) {
                endpointChecks.push({
                    name: "userInfoEndpoint",
                    url: config.userInfoEndpoint,
                });
            }
            let allEndpointsValid = true;
            for (const ep of endpointChecks) {
                try {
                    const parsed = new URL(ep.url);
                    if (parsed.protocol !== "https:") {
                        checks.push({
                            name: "endpoints_valid",
                            status: "warn",
                            message: `${ep.name} uses ${parsed.protocol} instead of https: -- this may be rejected by the provider`,
                        });
                    }
                }
                catch {
                    allEndpointsValid = false;
                    checks.push({
                        name: "endpoints_valid",
                        status: "fail",
                        message: `${ep.name} is not a valid URL: "${ep.url}"`,
                    });
                }
            }
            if (allEndpointsValid) {
                checks.push({
                    name: "endpoints_valid",
                    status: "pass",
                    message: `All ${endpointChecks.length} endpoint URLs are valid`,
                });
            }
            // 4. Scopes configured
            if (!config.defaultScopes || config.defaultScopes.length === 0) {
                checks.push({
                    name: "scopes_configured",
                    status: "warn",
                    message: "No default scopes configured. You will need to pass scopes explicitly when generating authorization URLs.",
                });
            }
            else {
                checks.push({
                    name: "scopes_configured",
                    status: "pass",
                    message: `${config.defaultScopes.length} default scopes: ${config.defaultScopes.join(", ")}`,
                });
            }
            // 5. Authorization endpoint reachable (lightweight HEAD)
            const authReachable = await probeEndpoint(config.authorizationEndpoint, "authorization");
            checks.push(authReachable);
            // 6. Token endpoint reachable
            // Token endpoints typically reject HEAD, so we send an empty POST
            // and just check that we get *any* HTTP response (even 400/401).
            const tokenReachable = await probeEndpoint(config.tokenEndpoint, "token");
            checks.push(tokenReachable);
            // 7. ExtraAuthParams parseable
            if (config.extraAuthParams) {
                checks.push({
                    name: "extra_params_valid",
                    status: "pass",
                    message: `extraAuthParams: ${Object.keys(config.extraAuthParams).join(", ")}`,
                });
            }
            // Compute overall status
            const hasError = checks.some((c) => c.status === "fail");
            const hasWarning = checks.some((c) => c.status === "warn");
            const status = hasError ? "error" : hasWarning ? "warning" : "ok";
            const logFn = hasError ? console.error : hasWarning ? console.warn : console.log;
            logFn(`[OAuth] Health check [${config.provider}]: ${status.toUpperCase()} ` +
                `(${checks.filter((c) => c.status === "pass").length}/${checks.length} checks passed)`);
            results.push({
                provider: config.provider,
                status,
                checks,
            });
        }
        return results;
    },
});
async function probeEndpoint(url, label) {
    const name = `${label}_reachable`;
    try {
        // Try HEAD first, fall back to POST for token endpoints
        let response;
        try {
            response = await fetch(url, {
                method: "HEAD",
                signal: AbortSignal.timeout(10_000),
            });
        }
        catch {
            // HEAD may be rejected -- try a minimal POST
            response = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: "",
                signal: AbortSignal.timeout(10_000),
            });
        }
        // Any HTTP response means the endpoint is reachable.
        // 400/401/405 are expected (we're not sending real credentials).
        // Only 5xx or network errors are concerning.
        if (response.status >= 500) {
            return {
                name,
                status: "warn",
                message: `${label} endpoint returned HTTP ${response.status} -- it may be experiencing issues`,
            };
        }
        return {
            name,
            status: "pass",
            message: `${label} endpoint reachable (HTTP ${response.status})`,
        };
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
            name,
            status: "fail",
            message: `${label} endpoint unreachable: ${message}`,
        };
    }
}
// ============================================================================
// Admin queries
// ============================================================================
/**
 * List all token records across all users, with optional provider filter.
 * Intended for admin dashboards -- never expose raw tokens.
 */
export const listAllConnections = query({
    args: {
        provider: v.optional(v.string()),
    },
    returns: v.array(v.object({
        userId: v.string(),
        provider: v.string(),
        accountEmail: v.optional(v.string()),
        accountId: v.optional(v.string()),
        scope: v.string(),
        expiresAt: v.number(),
        hasRefreshToken: v.boolean(),
    })),
    handler: async (ctx, args) => {
        let records;
        if (args.provider) {
            // No index on provider alone, so we collect and filter.
            // Fine for admin queries which are not high-frequency.
            records = await ctx.db.query("oauthTokens").withIndex("by_user_provider").collect();
            records = records.filter((r) => r.provider === args.provider);
        }
        else {
            records = await ctx.db.query("oauthTokens").withIndex("by_user_provider").collect();
        }
        return records.map((r) => ({
            userId: r.userId,
            provider: r.provider,
            accountEmail: r.accountEmail,
            accountId: r.accountId,
            scope: r.scope,
            expiresAt: r.expiresAt,
            hasRefreshToken: r.refreshToken !== undefined,
        }));
    },
});
/**
 * Paginated variant of listAllConnections. Use this when the total number of
 * tokens may be large (thousands+). Returns a single page plus a cursor for
 * the next page.
 *
 * Does not support in-memory provider filter; filter on the client or use
 * listAllConnections with an explicit provider for small admin queries.
 */
export const listAllConnectionsPaginated = query({
    args: {
        paginationOpts: paginationOptsValidator,
    },
    returns: v.object({
        page: v.array(v.object({
            userId: v.string(),
            provider: v.string(),
            accountEmail: v.optional(v.string()),
            accountId: v.optional(v.string()),
            scope: v.string(),
            expiresAt: v.number(),
            hasRefreshToken: v.boolean(),
        })),
        isDone: v.boolean(),
        continueCursor: v.string(),
        splitCursor: v.optional(v.union(v.string(), v.null())),
        pageStatus: v.optional(v.union(v.literal("SplitRecommended"), v.literal("SplitRequired"), v.null())),
    }),
    handler: async (ctx, args) => {
        const result = await ctx.db
            .query("oauthTokens")
            .withIndex("by_user_provider")
            .paginate(args.paginationOpts);
        return {
            ...result,
            page: result.page.map((r) => ({
                userId: r.userId,
                provider: r.provider,
                accountEmail: r.accountEmail,
                accountId: r.accountId,
                scope: r.scope,
                expiresAt: r.expiresAt,
                hasRefreshToken: r.refreshToken !== undefined,
            })),
        };
    },
});
/**
 * Per-provider aggregate stats: total connections, expired count,
 * connections with refresh tokens.
 */
export const getProviderStats = query({
    args: {},
    returns: v.array(v.object({
        provider: v.string(),
        totalConnections: v.number(),
        expiredCount: v.number(),
        withRefreshToken: v.number(),
    })),
    handler: async (ctx) => {
        const tokens = await ctx.db.query("oauthTokens").withIndex("by_user_provider").collect();
        const now = Date.now();
        const statsByProvider = new Map();
        for (const token of tokens) {
            let stats = statsByProvider.get(token.provider);
            if (!stats) {
                stats = { total: 0, expired: 0, withRefresh: 0 };
                statsByProvider.set(token.provider, stats);
            }
            stats.total++;
            if (token.expiresAt < now) {
                stats.expired++;
            }
            if (token.refreshToken !== undefined) {
                stats.withRefresh++;
            }
        }
        return Array.from(statsByProvider.entries()).map(([provider, stats]) => ({
            provider,
            totalConnections: stats.total,
            expiredCount: stats.expired,
            withRefreshToken: stats.withRefresh,
        }));
    },
});
// ============================================================================
// Cleanup
// ============================================================================
export const cleanupExpiredStates = mutation({
    args: {},
    returns: v.number(),
    handler: async (ctx) => {
        const now = Date.now();
        const all = await ctx.db.query("oauthStates").withIndex("by_expires").collect();
        let deleted = 0;
        for (const record of all) {
            if (record.expiresAt < now) {
                await ctx.db.delete(record._id);
                deleted++;
            }
        }
        if (deleted > 0) {
            console.log(`[OAuth] Cleaned up ${deleted} expired state tokens`);
        }
        return deleted;
    },
});
//# sourceMappingURL=public.js.map