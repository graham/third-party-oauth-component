import { v } from "convex/values";

import { internal } from "../_generated/api";
import { action } from "../_generated/server";
import { auth } from "../auth";
import type { GoogleProfileResult, RevokeResult, ValidTokenResult } from "./actions";

type NotAuthenticated = { success: false; error: string; errorCode?: "AUTH_REQUIRED" };

export const fetchGoogleProfile = action({
  args: {
    accountEmail: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<GoogleProfileResult | NotAuthenticated> => {
    const userId = await auth.getUserId(ctx);
    if (!userId) {
      return { success: false, error: "Not authenticated" };
    }

    return await ctx.runAction(internal.oauth.actions.fetchGoogleProfile, {
      userId: userId.toString(),
      accountEmail: args.accountEmail,
    });
  },
});

export const revokeAndDisconnect = action({
  args: {
    provider: v.string(),
    accountEmail: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<RevokeResult> => {
    const userId = await auth.getUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    return await ctx.runAction(internal.oauth.actions.revokeAndDisconnect, {
      userId: userId.toString(),
      provider: args.provider,
      accountEmail: args.accountEmail,
    });
  },
});

export const getValidToken = action({
  args: {
    provider: v.string(),
    accountEmail: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<ValidTokenResult | NotAuthenticated> => {
    const userId = await auth.getUserId(ctx);
    if (!userId) {
      return { success: false, error: "Not authenticated", errorCode: "AUTH_REQUIRED" };
    }

    return await ctx.runAction(internal.oauth.actions.getValidToken, {
      userId: userId.toString(),
      provider: args.provider,
      accountEmail: args.accountEmail,
    });
  },
});
