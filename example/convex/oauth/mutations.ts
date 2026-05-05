import { v } from "convex/values";

import { mutation } from "../_generated/server";
import { auth } from "../auth";
import { oauthClient, SHAREABLE_TTL } from "../oauthSetup";

export const getAuthorizationUrl = mutation({
  args: {
    provider: v.string(),
    loginHint: v.optional(v.string()),
    stateTtlMs: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    return await oauthClient.getAuthorizationUrl(ctx, {
      userId: userId.toString(),
      provider: args.provider,
      loginHint: args.loginHint,
      stateTtlMs: args.stateTtlMs,
    });
  },
});

// Generates a shareable authorization URL with an extended 1-hour TTL.
// The URL can be pasted into a different browser (e.g. one logged into a work
// account) and the token will still be attributed to the current user.
export const generateShareableUrl = mutation({
  args: {
    provider: v.string(),
    loginHint: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    return await oauthClient.getAuthorizationUrl(ctx, {
      userId: userId.toString(),
      provider: args.provider,
      loginHint: args.loginHint,
      stateTtlMs: SHAREABLE_TTL,
    });
  },
});

export const disconnect = mutation({
  args: {
    provider: v.string(),
    accountEmail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    await oauthClient.disconnect(ctx, {
      userId: userId.toString(),
      provider: args.provider,
      accountEmail: args.accountEmail,
    });
  },
});
