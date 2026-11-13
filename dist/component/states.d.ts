import { type MutationCtx } from "./_generated/server.js";
/**
 * Delete up to one batch of expired OAuth state tokens using the
 * `by_expires` index range, so cost scales with the number of expired
 * rows rather than the table size. Returns the number deleted.
 */
export declare function deleteExpiredStates(ctx: MutationCtx, limit?: number): Promise<number>;
/**
 * Cron entry point. Drains expired states in batches, rescheduling itself
 * while full batches are still being found.
 */
export declare const cleanupExpired: import("convex/server").RegisteredMutation<"internal", {}, Promise<null>>;
//# sourceMappingURL=states.d.ts.map