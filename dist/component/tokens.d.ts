import type { Id } from "./_generated/dataModel.js";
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
}, Promise<null>>;
export declare const claimRefreshLock: import("convex/server").RegisteredMutation<"internal", {
    now: number;
    tokenId: import("convex/values").GenericId<"oauthTokens">;
}, Promise<{
    claimed: false;
    reason: "not_found";
} | {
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
    claimed: true;
}>>;
export declare const clearRefreshLock: import("convex/server").RegisteredMutation<"internal", {
    error?: string | undefined;
    errorAt?: number | undefined;
    tokenId: import("convex/values").GenericId<"oauthTokens">;
}, Promise<null>>;
export declare const deleteTokenRecord: import("convex/server").RegisteredMutation<"internal", {
    accountEmail?: string | undefined;
    provider: string;
    userId: string;
}, Promise<null>>;
//# sourceMappingURL=tokens.d.ts.map