import { v } from "convex/values";

import { query } from "../_generated/server";
import { auth } from "../auth";
import { oauthClient } from "../oauthSetup";

export const listMyConnections = query({
  args: {},
  handler: async (ctx) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) {
      return [];
    }

    return await oauthClient.listConnections(ctx, {
      userId: userId.toString(),
    });
  },
});

export const getMyTokenInfo = query({
  args: {
    provider: v.string(),
    accountEmail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) {
      return null;
    }

    return await oauthClient.getTokenInfo(ctx, {
      userId: userId.toString(),
      provider: args.provider,
      accountEmail: args.accountEmail,
    });
  },
});
