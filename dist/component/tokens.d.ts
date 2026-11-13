import type { Id } from "./_generated/dataModel.js";
export declare const getTokenRecord: import("convex/server").RegisteredQuery<"internal", {
    accountEmail?: string | undefined;
    provider: string;
    userId: string;
}, Promise<{
    _creationTime: number;
    _id: import("convex/values").GenericId<"oauthTokens">;
    accessToken: string;
    accountEmail?: string | undefined;
    accountId?: string | undefined;
    expiresAt: number;
    lastRefreshError?: string | undefined;
    lastRefreshErrorAt?: number | undefined;
    provider: string;
    providerConfig?: string | undefined;
    rawTokenResponse?: string | undefined;
    refreshAttemptedAt?: number | undefined;
    refreshToken?: string | undefined;
    scope: string;
    tokenType: string;
    userId: string;
    webhookChannelId?: string | undefined;
    webhookCursor?: string | undefined;
    webhookExpiration?: number | undefined;
} | null>>;
/**
 * Get token record with ambiguity check.
 * Returns the record if found, null if not found,
 or { ambiguous: true, accountEmails: string[] } if multiple accounts exist.
 */
export type TokenLookupResult = {
    _id: Id<"oauthTokens">;
    accessToken: string;
    refreshToken?: string;
    expiresAt: number;
    providerConfig?: string;
    accountEmail?: string;
} | {
    ambiguous: true;
    accountEmails: string[];
} | null;
export declare const getTokenRecordWithAmbiguityCheck: import("convex/server").RegisteredQuery<"internal", {
    accountEmail?: string | undefined;
    provider: string;
    userId: string;
}, Promise<{
    _id: import("convex/values").GenericId<"oauthTokens">;
    accessToken: string;
    refreshToken: string | undefined;
    expiresAt: number;
    providerConfig: string | undefined;
    accountEmail: string | undefined;
    ambiguous?: undefined;
    accountEmails?: undefined;
} | {
    _id?: undefined;
    accessToken?: undefined;
    refreshToken?: undefined;
    expiresAt?: undefined;
    providerConfig?: undefined;
    accountEmail?: undefined;
    ambiguous: true;
    accountEmails: string[];
} | null>>;
export declare const listTokenRecordsForProvider: import("convex/server").RegisteredQuery<"internal", {
    provider: string;
    userId: string;
}, Promise<{
    _creationTime: number;
    _id: import("convex/values").GenericId<"oauthTokens">;
    accessToken: string;
    accountEmail?: string | undefined;
    accountId?: string | undefined;
    expiresAt: number;
    lastRefreshError?: string | undefined;
    lastRefreshErrorAt?: number | undefined;
    provider: string;
    providerConfig?: string | undefined;
    rawTokenResponse?: string | undefined;
    refreshAttemptedAt?: number | undefined;
    refreshToken?: string | undefined;
    scope: string;
    tokenType: string;
    userId: string;
    webhookChannelId?: string | undefined;
    webhookCursor?: string | undefined;
    webhookExpiration?: number | undefined;
}[]>>;
export declare const upsertTokenRecord: import("convex/server").RegisteredMutation<"internal", {
    accessToken: string;
    accountEmail?: string | undefined;
    accountId?: string | undefined;
    expiresAt: number;
    provider: string;
    providerConfig?: string | undefined;
    rawTokenResponse?: string | undefined;
    refreshToken?: string | undefined;
    scope: string;
    tokenType: string;
    userId: string;
}, Promise<import("convex/values").GenericId<"oauthTokens">>>;
export declare const updateTokenFields: import("convex/server").RegisteredMutation<"internal", {
    accessToken: string;
    expiresAt: number;
    refreshToken?: string | undefined;
    tokenId: import("convex/values").GenericId<"oauthTokens">;
}, Promise<void>>;
export declare const claimRefreshLock: import("convex/server").RegisteredMutation<"internal", {
    now: number;
    tokenId: import("convex/values").GenericId<"oauthTokens">;
}, Promise<{
    claimed: false;
    reason: "already_fresh";
    accessToken: string;
    expiresAt: number;
} | {
    claimed: false;
    reason: "lock_held";
} | {
    claimed: false;
    reason: "failure_cooldown";
    lastRefreshError?: string;
} | {
    claimed: boolean;
    reason: "not_found";
} | {
    reason?: undefined;
    claimed: boolean;
}>>;
export declare const clearRefreshLock: import("convex/server").RegisteredMutation<"internal", {
    error?: string | undefined;
    errorAt?: number | undefined;
    tokenId: import("convex/values").GenericId<"oauthTokens">;
}, Promise<void>>;
export declare const deleteTokenRecord: import("convex/server").RegisteredMutation<"internal", {
    accountEmail?: string | undefined;
    provider: string;
    userId: string;
}, Promise<void>>;
//# sourceMappingURL=tokens.d.ts.map