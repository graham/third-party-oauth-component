import { v } from "convex/values";
import { internal } from "./_generated/api.js";
import { internalMutation } from "./_generated/server.js";
const CLEANUP_BATCH_SIZE = 500;
/**
 * Delete up to one batch of expired OAuth state tokens using the
 * `by_expires` index range, so cost scales with the number of expired
 * rows rather than the table size. Returns the number deleted.
 */
export async function deleteExpiredStates(ctx, limit = CLEANUP_BATCH_SIZE) {
    const now = Date.now();
    const expired = await ctx.db
        .query("oauthStates")
        .withIndex("by_expires", (q) => q.lt("expiresAt", now))
        .take(limit);
    for (const record of expired) {
        await ctx.db.delete("oauthStates", record._id);
    }
    if (expired.length > 0) {
        console.log(`[OAuth] Cleaned up ${expired.length} expired state tokens`);
    }
    return expired.length;
}
/**
 * Cron entry point. Drains expired states in batches, rescheduling itself
 * while full batches are still being found.
 */
export const cleanupExpired = internalMutation({
    args: {},
    returns: v.null(),
    handler: async (ctx) => {
        const deleted = await deleteExpiredStates(ctx);
        if (deleted === CLEANUP_BATCH_SIZE) {
            await ctx.scheduler.runAfter(0, internal.states.cleanupExpired, {});
        }
        return null;
    },
});
//# sourceMappingURL=states.js.map