export const LOCK_TTL_MS = 30_000;
export const FAILURE_COOLDOWN_MS = 15_000;
export const TOKEN_EXPIRY_BUFFER_MS = 60_000;

export interface RefreshLockState {
  expiresAt: number;
  refreshAttemptedAt?: number;
  lastRefreshError?: string;
  lastRefreshErrorAt?: number;
}

export type ClaimResult =
  | { claimed: true }
  | { claimed: false; reason: "not_found" }
  | { claimed: false; reason: "already_fresh"; accessToken: string; expiresAt: number }
  | { claimed: false; reason: "lock_held" }
  | { claimed: false; reason: "failure_cooldown"; lastRefreshError?: string };

export function evaluateRefreshLock(
  record: RefreshLockState & { accessToken: string },
  now: number,
): ClaimResult {
  if (record.expiresAt > now + TOKEN_EXPIRY_BUFFER_MS) {
    return {
      claimed: false,
      reason: "already_fresh",
      accessToken: record.accessToken,
      expiresAt: record.expiresAt,
    };
  }

  if (record.refreshAttemptedAt && now - record.refreshAttemptedAt < LOCK_TTL_MS) {
    return { claimed: false, reason: "lock_held" };
  }

  if (record.lastRefreshErrorAt && now - record.lastRefreshErrorAt < FAILURE_COOLDOWN_MS) {
    return {
      claimed: false,
      reason: "failure_cooldown",
      lastRefreshError: record.lastRefreshError,
    };
  }

  return { claimed: true };
}
