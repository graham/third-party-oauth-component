import { query } from "./_generated/server";
import { auth } from "./auth";

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const userId = await auth.getUserId(ctx);

    if (!userId) {
      return null;
    }

    const user = await ctx.db.get(userId);

    // Get session information
    const sessions = await ctx.db
      .query("authSessions")
      .withIndex("userId", (q) => q.eq("userId", userId))
      .collect();

    // Find the most recent active session
    const activeSession = sessions
      .filter((s) => s.expirationTime > Date.now())
      .sort((a, b) => b.expirationTime - a.expirationTime)[0];

    return {
      ...user,
      sessionExpiresAt: activeSession?.expirationTime ?? null,
    };
  },
});
