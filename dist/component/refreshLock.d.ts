export declare const LOCK_TTL_MS = 30000;
export declare const FAILURE_COOLDOWN_MS = 15000;
export declare const TOKEN_EXPIRY_BUFFER_MS = 60000;
export interface RefreshLockState {
    expiresAt: number;
    refreshAttemptedAt?: number;
    lastRefreshError?: string;
    lastRefreshErrorAt?: number;
}
export type ClaimResult = {
    claimed: true;
} | {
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
};
export declare function evaluateRefreshLock(record: RefreshLockState & {
    accessToken: string;
}, now: number): ClaimResult;
//# sourceMappingURL=refreshLock.d.ts.map