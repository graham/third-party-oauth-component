import { describe, it, expect } from "vitest";

import {
  evaluateRefreshLock,
  LOCK_TTL_MS,
  FAILURE_COOLDOWN_MS,
  TOKEN_EXPIRY_BUFFER_MS,
} from "../src/component/refreshLock.js";

describe("evaluateRefreshLock", () => {
  const now = 1700000000000;

  function record(overrides: {
    expiresAt: number;
    accessToken?: string;
    refreshAttemptedAt?: number;
    lastRefreshError?: string;
    lastRefreshErrorAt?: number;
  }) {
    return { accessToken: "tok_default", ...overrides };
  }

  it("claims lock when token is expired and no prior attempts", () => {
    const result = evaluateRefreshLock(record({ expiresAt: now - 1000 }), now);
    expect(result).toEqual({ claimed: true });
  });

  it("claims lock when token is within the expiry buffer window", () => {
    const result = evaluateRefreshLock(record({ expiresAt: now + 30_000 }), now);
    expect(result).toEqual({ claimed: true });
  });

  it("claims lock at the exact buffer boundary (expiresAt == now + buffer)", () => {
    const result = evaluateRefreshLock(record({ expiresAt: now + TOKEN_EXPIRY_BUFFER_MS }), now);
    expect(result).toEqual({ claimed: true });
  });

  it("rejects with already_fresh when token is valid beyond buffer", () => {
    const rec = record({
      expiresAt: now + TOKEN_EXPIRY_BUFFER_MS + 1,
      accessToken: "tok_fresh",
    });
    const result = evaluateRefreshLock(rec, now);
    expect(result).toEqual({
      claimed: false,
      reason: "already_fresh",
      accessToken: "tok_fresh",
      expiresAt: rec.expiresAt,
    });
  });

  it("rejects with lock_held when lock is active", () => {
    const result = evaluateRefreshLock(
      record({
        expiresAt: now - 1000,
        refreshAttemptedAt: now - 5_000,
      }),
      now,
    );
    expect(result).toEqual({ claimed: false, reason: "lock_held" });
  });

  it("rejects with lock_held at the exact TTL boundary", () => {
    // refreshAttemptedAt was exactly LOCK_TTL_MS - 1 ago (still within window)
    const result = evaluateRefreshLock(
      record({
        expiresAt: now - 1000,
        refreshAttemptedAt: now - LOCK_TTL_MS + 1,
      }),
      now,
    );
    expect(result).toEqual({ claimed: false, reason: "lock_held" });
  });

  it("claims lock when prior lock has expired (stale lock)", () => {
    const result = evaluateRefreshLock(
      record({
        expiresAt: now - 1000,
        refreshAttemptedAt: now - LOCK_TTL_MS - 1,
      }),
      now,
    );
    expect(result).toEqual({ claimed: true });
  });

  it("claims lock when refreshAttemptedAt is exactly at TTL boundary", () => {
    // now - refreshAttemptedAt === LOCK_TTL_MS, not less than, so lock is expired
    const result = evaluateRefreshLock(
      record({
        expiresAt: now - 1000,
        refreshAttemptedAt: now - LOCK_TTL_MS,
      }),
      now,
    );
    expect(result).toEqual({ claimed: true });
  });

  it("rejects with failure_cooldown when recent error exists", () => {
    const result = evaluateRefreshLock(
      record({
        expiresAt: now - 1000,
        lastRefreshError: "HTTP 401: Unauthorized",
        lastRefreshErrorAt: now - 5_000,
      }),
      now,
    );
    expect(result).toEqual({
      claimed: false,
      reason: "failure_cooldown",
      lastRefreshError: "HTTP 401: Unauthorized",
    });
  });

  it("claims lock after failure cooldown expires", () => {
    const result = evaluateRefreshLock(
      record({
        expiresAt: now - 1000,
        lastRefreshError: "HTTP 401",
        lastRefreshErrorAt: now - FAILURE_COOLDOWN_MS - 1,
      }),
      now,
    );
    expect(result).toEqual({ claimed: true });
  });

  it("claims lock when lastRefreshErrorAt is exactly at cooldown boundary", () => {
    const result = evaluateRefreshLock(
      record({
        expiresAt: now - 1000,
        lastRefreshError: "HTTP 401",
        lastRefreshErrorAt: now - FAILURE_COOLDOWN_MS,
      }),
      now,
    );
    expect(result).toEqual({ claimed: true });
  });

  it("lock_held takes priority over failure_cooldown", () => {
    const result = evaluateRefreshLock(
      record({
        expiresAt: now - 1000,
        refreshAttemptedAt: now - 5_000,
        lastRefreshErrorAt: now - 5_000,
        lastRefreshError: "some error",
      }),
      now,
    );
    expect(result).toEqual({ claimed: false, reason: "lock_held" });
  });

  it("returns failure_cooldown with undefined lastRefreshError if not set", () => {
    const result = evaluateRefreshLock(
      record({
        expiresAt: now - 1000,
        lastRefreshErrorAt: now - 5_000,
      }),
      now,
    );
    expect(result).toEqual({
      claimed: false,
      reason: "failure_cooldown",
      lastRefreshError: undefined,
    });
  });

  it("ignores stale error when lock is also stale", () => {
    const result = evaluateRefreshLock(
      record({
        expiresAt: now - 1000,
        refreshAttemptedAt: now - LOCK_TTL_MS - 1000,
        lastRefreshError: "old error",
        lastRefreshErrorAt: now - FAILURE_COOLDOWN_MS - 1000,
      }),
      now,
    );
    expect(result).toEqual({ claimed: true });
  });
});

describe("refresh lock constants", () => {
  it("lock TTL is 30 seconds", () => {
    expect(LOCK_TTL_MS).toBe(30_000);
  });

  it("failure cooldown is 15 seconds", () => {
    expect(FAILURE_COOLDOWN_MS).toBe(15_000);
  });

  it("cooldown is shorter than lock TTL", () => {
    expect(FAILURE_COOLDOWN_MS).toBeLessThan(LOCK_TTL_MS);
  });

  it("expiry buffer is 60 seconds", () => {
    expect(TOKEN_EXPIRY_BUFFER_MS).toBe(60_000);
  });
});
