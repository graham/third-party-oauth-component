import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server.js";
import { OAuthError } from "./errors.js";
import { evaluateRefreshLock } from "./refreshLock.js";
// --- Token CRUD ---
export const getTokenRecord = internalQuery({
    args: {
        userId: v.string(),
        provider: v.string(),
        accountEmail: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        if (args.accountEmail !== undefined) {
            return await ctx.db
                .query("oauthTokens")
                .withIndex("by_user_provider_account", (q) => q
                .eq("userId", args.userId)
                .eq("provider", args.provider)
                .eq("accountEmail", args.accountEmail))
                .unique();
        }
        return await ctx.db
            .query("oauthTokens")
            .withIndex("by_user_provider", (q) => q.eq("userId", args.userId).eq("provider", args.provider))
            .first();
    },
});
/**
 * Get token record with ambiguity check.
 * Returns the record if found, null if not found,
 or { ambiguous: true, accountEmails: string[] } if multiple accounts exist.
 */
export const getTokenRecordWithAmbiguityCheck = internalQuery({
    args: {
        userId: v.string(),
        provider: v.string(),
        accountEmail: v.optional(v.string()),
    },
    returns: v.union(v.object({
        _id: v.id("oauthTokens"),
        accessToken: v.string(),
        refreshToken: v.optional(v.string()),
        expiresAt: v.number(),
        providerConfig: v.optional(v.string()),
        accountEmail: v.optional(v.string()),
    }), v.object({
        ambiguous: v.literal(true),
        accountEmails: v.array(v.string()),
    }), v.null()),
    handler: async (ctx, args) => {
        if (args.accountEmail !== undefined) {
            const record = await ctx.db
                .query("oauthTokens")
                .withIndex("by_user_provider_account", (q) => q
                .eq("userId", args.userId)
                .eq("provider", args.provider)
                .eq("accountEmail", args.accountEmail))
                .unique();
            return record
                ? {
                    _id: record._id,
                    accessToken: record.accessToken,
                    refreshToken: record.refreshToken,
                    expiresAt: record.expiresAt,
                    providerConfig: record.providerConfig,
                    accountEmail: record.accountEmail,
                }
                : null;
        }
        // Get all records for this user+provider to check for ambiguity
        const records = await ctx.db
            .query("oauthTokens")
            .withIndex("by_user_provider", (q) => q.eq("userId", args.userId).eq("provider", args.provider))
            .collect();
        if (records.length === 0) {
            return null;
        }
        if (records.length > 1) {
            return {
                ambiguous: true,
                accountEmails: records.map((r) => r.accountEmail ?? "(no email)"),
            };
        }
        const record = records[0];
        return {
            _id: record._id,
            accessToken: record.accessToken,
            refreshToken: record.refreshToken,
            expiresAt: record.expiresAt,
            providerConfig: record.providerConfig,
            accountEmail: record.accountEmail,
        };
    },
});
export const listTokenRecordsForProvider = internalQuery({
    args: {
        userId: v.string(),
        provider: v.string(),
    },
    handler: async (ctx, args) => {
        return await ctx.db
            .query("oauthTokens")
            .withIndex("by_user_provider", (q) => q.eq("userId", args.userId).eq("provider", args.provider))
            .collect();
    },
});
export const upsertTokenRecord = internalMutation({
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
        providerConfig: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const existing = args.accountEmail !== undefined
            ? await ctx.db
                .query("oauthTokens")
                .withIndex("by_user_provider_account", (q) => q
                .eq("userId", args.userId)
                .eq("provider", args.provider)
                .eq("accountEmail", args.accountEmail))
                .unique()
            : await ctx.db
                .query("oauthTokens")
                .withIndex("by_user_provider", (q) => q.eq("userId", args.userId).eq("provider", args.provider))
                .first();
        if (existing) {
            await ctx.db.patch(existing._id, {
                accessToken: args.accessToken,
                refreshToken: args.refreshToken ?? existing.refreshToken,
                tokenType: args.tokenType,
                scope: args.scope,
                expiresAt: args.expiresAt,
                rawTokenResponse: args.rawTokenResponse,
                accountEmail: args.accountEmail ?? existing.accountEmail,
                accountId: args.accountId ?? existing.accountId,
                providerConfig: args.providerConfig ?? existing.providerConfig,
            });
            return existing._id;
        }
        return await ctx.db.insert("oauthTokens", {
            userId: args.userId,
            provider: args.provider,
            accessToken: args.accessToken,
            refreshToken: args.refreshToken,
            tokenType: args.tokenType,
            scope: args.scope,
            expiresAt: args.expiresAt,
            rawTokenResponse: args.rawTokenResponse,
            accountEmail: args.accountEmail,
            accountId: args.accountId,
            providerConfig: args.providerConfig,
        });
    },
});
export const updateTokenFields = internalMutation({
    args: {
        tokenId: v.id("oauthTokens"),
        accessToken: v.string(),
        refreshToken: v.optional(v.string()),
        expiresAt: v.number(),
    },
    handler: async (ctx, args) => {
        const patch = {
            accessToken: args.accessToken,
            expiresAt: args.expiresAt,
        };
        if (args.refreshToken !== undefined) {
            patch.refreshToken = args.refreshToken;
        }
        await ctx.db.patch(args.tokenId, patch);
    },
});
export const claimRefreshLock = internalMutation({
    args: {
        tokenId: v.id("oauthTokens"),
        now: v.number(),
    },
    handler: async (ctx, args) => {
        const record = await ctx.db.get(args.tokenId);
        if (!record) {
            return { claimed: false, reason: "not_found" };
        }
        const result = evaluateRefreshLock(record, args.now);
        if (!result.claimed) {
            return result;
        }
        await ctx.db.patch(args.tokenId, { refreshAttemptedAt: args.now });
        return { claimed: true };
    },
});
export const clearRefreshLock = internalMutation({
    args: {
        tokenId: v.id("oauthTokens"),
        error: v.optional(v.string()),
        errorAt: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const record = await ctx.db.get(args.tokenId);
        if (!record)
            return;
        if (args.error && args.errorAt) {
            await ctx.db.patch(args.tokenId, {
                refreshAttemptedAt: undefined,
                lastRefreshError: args.error,
                lastRefreshErrorAt: args.errorAt,
            });
        }
        else {
            await ctx.db.patch(args.tokenId, {
                refreshAttemptedAt: undefined,
                lastRefreshError: undefined,
                lastRefreshErrorAt: undefined,
            });
        }
    },
});
export const deleteTokenRecord = internalMutation({
    args: {
        userId: v.string(),
        provider: v.string(),
        accountEmail: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        if (args.accountEmail !== undefined) {
            const record = await ctx.db
                .query("oauthTokens")
                .withIndex("by_user_provider_account", (q) => q
                .eq("userId", args.userId)
                .eq("provider", args.provider)
                .eq("accountEmail", args.accountEmail))
                .unique();
            if (!record) {
                throw new OAuthError({
                    code: "TOKEN_NOT_FOUND",
                    message: `No token record for user "${args.userId}" with provider "${args.provider}" account "${args.accountEmail}"`,
                    provider: args.provider,
                    step: "deleteToken",
                });
            }
            await ctx.db.delete(record._id);
            return;
        }
        const records = await ctx.db
            .query("oauthTokens")
            .withIndex("by_user_provider", (q) => q.eq("userId", args.userId).eq("provider", args.provider))
            .collect();
        if (records.length === 0) {
            throw new OAuthError({
                code: "TOKEN_NOT_FOUND",
                message: `No token record for user "${args.userId}" with provider "${args.provider}"`,
                provider: args.provider,
                step: "deleteToken",
            });
        }
        if (records.length > 1) {
            throw new OAuthError({
                code: "AMBIGUOUS_ACCOUNT",
                message: `Multiple accounts are connected for user "${args.userId}" with provider "${args.provider}". ` +
                    `Specify accountEmail to identify which account to delete.`,
                provider: args.provider,
                step: "deleteToken",
            });
        }
        await ctx.db.delete(records[0]._id);
    },
});
//# sourceMappingURL=tokens.js.map