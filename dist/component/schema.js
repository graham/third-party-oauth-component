import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
export default defineSchema({
    // Per-user, per-provider token storage.
    oauthTokens: defineTable({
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
        webhookChannelId: v.optional(v.string()),
        webhookExpiration: v.optional(v.number()),
        // Opaque incremental-sync cursor for providers that deliver a
        // change-signal webhook rather than the changed data itself (Gmail's
        // historyId, Calendar's syncToken, ...). The component never interprets
        // this value -- it's just persisted per-connection and handed back.
        webhookCursor: v.optional(v.string()),
        refreshAttemptedAt: v.optional(v.number()),
        lastRefreshError: v.optional(v.string()),
        lastRefreshErrorAt: v.optional(v.number()),
    })
        .index("by_user_provider", ["userId", "provider"])
        .index("by_user_provider_account", ["userId", "provider", "accountEmail"])
        .index("by_provider", ["provider"])
        .index("by_webhook_channel", ["webhookChannelId"]),
    // Ephemeral CSRF state tokens for the OAuth authorization flow.
    // Consumed on callback, cleaned up by cron if abandoned.
    oauthStates: defineTable({
        state: v.string(),
        userId: v.string(),
        provider: v.string(),
        scopes: v.string(),
        redirectUri: v.string(),
        codeVerifier: v.optional(v.string()),
        metadata: v.optional(v.string()),
        providerConfig: v.string(),
        expiresAt: v.number(),
        loginHint: v.optional(v.string()),
    })
        .index("by_state", ["state"])
        .index("by_expires", ["expiresAt"])
        .index("by_provider", ["provider"]),
});
//# sourceMappingURL=schema.js.map