export declare const getTokenRecord: import("convex/server").RegisteredQuery<"internal", {
    accountEmail?: string | undefined;
    userId: string;
    provider: string;
}, Promise<{
    _id: import("convex/values").GenericId<"oauthTokens">;
    _creationTime: number;
    refreshToken?: string | undefined;
    rawTokenResponse?: string | undefined;
    accountEmail?: string | undefined;
    accountId?: string | undefined;
    providerConfig?: string | undefined;
    webhookChannelId?: string | undefined;
    webhookExpiration?: number | undefined;
    webhookCursor?: string | undefined;
    refreshAttemptedAt?: number | undefined;
    lastRefreshError?: string | undefined;
    lastRefreshErrorAt?: number | undefined;
    userId: string;
    provider: string;
    accessToken: string;
    tokenType: string;
    scope: string;
    expiresAt: number;
} | null>>;
/**
 * Get token record with ambiguity check.
 * Returns the record if found, null if not found,
 or { ambiguous: true, accountEmails: string[] } if multiple accounts exist.
 */
export declare const getTokenRecordWithAmbiguityCheck: import("convex/server").RegisteredQuery<"internal", {
    accountEmail?: string | undefined;
    userId: string;
    provider: string;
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
    ambiguous: true;
    accountEmails: string[];
    _id?: undefined;
    accessToken?: undefined;
    refreshToken?: undefined;
    expiresAt?: undefined;
    providerConfig?: undefined;
    accountEmail?: undefined;
} | null>>;
export declare const listTokenRecordsForProvider: import("convex/server").RegisteredQuery<"internal", {
    userId: string;
    provider: string;
}, Promise<{
    _id: import("convex/values").GenericId<"oauthTokens">;
    _creationTime: number;
    refreshToken?: string | undefined;
    rawTokenResponse?: string | undefined;
    accountEmail?: string | undefined;
    accountId?: string | undefined;
    providerConfig?: string | undefined;
    webhookChannelId?: string | undefined;
    webhookExpiration?: number | undefined;
    webhookCursor?: string | undefined;
    refreshAttemptedAt?: number | undefined;
    lastRefreshError?: string | undefined;
    lastRefreshErrorAt?: number | undefined;
    userId: string;
    provider: string;
    accessToken: string;
    tokenType: string;
    scope: string;
    expiresAt: number;
}[]>>;
export declare const upsertTokenRecord: import("convex/server").RegisteredMutation<"internal", {
    refreshToken?: string | undefined;
    rawTokenResponse?: string | undefined;
    accountEmail?: string | undefined;
    accountId?: string | undefined;
    providerConfig?: string | undefined;
    userId: string;
    provider: string;
    accessToken: string;
    tokenType: string;
    scope: string;
    expiresAt: number;
}, Promise<import("convex/values").GenericId<"oauthTokens">>>;
export declare const updateTokenFields: import("convex/server").RegisteredMutation<"internal", {
    refreshToken?: string | undefined;
    accessToken: string;
    expiresAt: number;
    tokenId: import("convex/values").GenericId<"oauthTokens">;
}, Promise<void>>;
export declare const claimRefreshLock: import("convex/server").RegisteredMutation<"internal", {
    tokenId: import("convex/values").GenericId<"oauthTokens">;
    now: number;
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
    claimed: boolean;
    reason?: undefined;
}>>;
export declare const clearRefreshLock: import("convex/server").RegisteredMutation<"internal", {
    error?: string | undefined;
    errorAt?: number | undefined;
    tokenId: import("convex/values").GenericId<"oauthTokens">;
}, Promise<void>>;
export declare const deleteTokenRecord: import("convex/server").RegisteredMutation<"internal", {
    accountEmail?: string | undefined;
    userId: string;
    provider: string;
}, Promise<void>>;
//# sourceMappingURL=tokens.d.ts.map