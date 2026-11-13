import { v } from "convex/values";

import { internalAction } from "../_generated/server";
import { oauthClient } from "../oauthSetup";

export type ValidTokenResult = Awaited<ReturnType<typeof oauthClient.getValidToken>>;
export type RevokeResult = Awaited<ReturnType<typeof oauthClient.revokeAndDisconnect>>;
export type GoogleProfileResult =
  | { success: true; profile: unknown }
  | { success: false; error: string; errorCode?: string };

export const getValidToken = internalAction({
  args: {
    userId: v.string(),
    provider: v.string(),
    accountEmail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await oauthClient.getValidToken(ctx, args);
  },
});

export const fetchGoogleProfile = internalAction({
  args: {
    userId: v.string(),
    accountEmail: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<GoogleProfileResult> => {
    const tokenResult = await oauthClient.getValidToken(ctx, {
      userId: args.userId,
      provider: "google",
      accountEmail: args.accountEmail,
    });

    if (!tokenResult.success || !tokenResult.accessToken) {
      return {
        success: false,
        error: tokenResult.error ?? "Failed to get access token",
        errorCode: tokenResult.errorCode,
      };
    }

    const response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenResult.accessToken}` },
    });

    if (!response.ok) {
      const body = await response.text();
      return {
        success: false,
        error: `Google API returned HTTP ${response.status}: ${body.slice(0, 200)}`,
      };
    }

    const profile: unknown = await response.json();
    return { success: true, profile };
  },
});

export const revokeAndDisconnect = internalAction({
  args: {
    userId: v.string(),
    provider: v.string(),
    accountEmail: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    return await oauthClient.revokeAndDisconnect(ctx, args);
  },
});
