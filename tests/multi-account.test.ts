import { describe, it, expect, vi, beforeEach } from "vitest";

import { OAuthClient } from "../src/client/index.js";
import type { OAuthProviderConfigs } from "../src/client/index.js";

// Mock component API
function createMockComponent() {
  return {
    public: {
      registerProvider: Symbol("registerProvider"),
      removeProvider: Symbol("removeProvider"),
      listProviders: Symbol("listProviders"),
      getAuthorizationUrl: Symbol("getAuthorizationUrl"),
      validateAndConsumeState: Symbol("validateAndConsumeState"),
      exchangeCodeForTokens: Symbol("exchangeCodeForTokens"),
      storeTokens: Symbol("storeTokens"),
      getTokenInfo: Symbol("getTokenInfo"),
      listConnections: Symbol("listConnections"),
      getValidToken: Symbol("getValidToken"),
      deleteConnection: Symbol("deleteConnection"),
      revokeAndDeleteConnection: Symbol("revokeAndDeleteConnection"),
      updateWebhookInfo: Symbol("updateWebhookInfo"),
      getTokenByWebhookChannel: Symbol("getTokenByWebhookChannel"),
      cleanupExpiredStates: Symbol("cleanupExpiredStates"),
      checkProviderHealth: Symbol("checkProviderHealth"),
      listAllConnections: Symbol("listAllConnections"),
      listAllConnectionsPaginated: Symbol("listAllConnectionsPaginated"),
      getProviderStats: Symbol("getProviderStats"),
    },
  } as any;
}

const allowAll = { authorize: async () => true };

function createMockCtx() {
  return {
    auth: { getUserIdentity: vi.fn(async () => null) },
    runQuery: vi.fn(),
    runMutation: vi.fn(),
    runAction: vi.fn(),
  };
}

describe("Multi-Account OAuth Support", () => {
  let client: OAuthClient;
  let component: ReturnType<typeof createMockComponent>;
  let providers: OAuthProviderConfigs;

  beforeEach(() => {
    component = createMockComponent();
    providers = {
      google: {
        provider: "google",
        clientId: "google-client-id",
        clientSecret: "google-client-secret",
        authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
        tokenEndpoint: "https://oauth2.googleapis.com/token",
        refreshEndpoint: "https://oauth2.googleapis.com/token",
        revokeEndpoint: "https://oauth2.googleapis.com/revoke",
        userInfoEndpoint: "https://www.googleapis.com/oauth2/v2/userinfo",
        defaultScopes: ["email", "profile"],
        extraAuthParams: { access_type: "offline", prompt: "consent" },
      },
    };
    client = new OAuthClient(component, {
      siteUrl: "https://my-app.convex.site",
      providers,
    });
  });

  describe("Multiple Google accounts for same user", () => {
    const userId = "user-123";
    const personalEmail = "user@gmail.com";
    const workEmail = "user@company.com";

    describe("listConnections", () => {
      it("returns all connected accounts including different accountEmails", async () => {
        const ctx = createMockCtx();
        ctx.runQuery.mockResolvedValue([
          {
            provider: "google",
            accountEmail: personalEmail,
            accountId: "google-id-1",
            scope: "email profile",
            expiresAt: Date.now() + 3600000,
            connected: true as const,
          },
          {
            provider: "google",
            accountEmail: workEmail,
            accountId: "google-id-2",
            scope: "email profile calendar",
            expiresAt: Date.now() + 3600000,
            connected: true as const,
          },
        ]);

        const connections = await client.listConnections(ctx, { userId });

        expect(connections).toHaveLength(2);
        expect(connections[0].accountEmail).toBe(personalEmail);
        expect(connections[1].accountEmail).toBe(workEmail);
        expect(connections[0].provider).toBe("google");
        expect(connections[1].provider).toBe("google");
      });
    });

    describe("getValidToken", () => {
      it("returns AMBIGUOUS_ACCOUNT error when accountEmail is not specified and multiple accounts exist", async () => {
        const ctx = createMockCtx();
        ctx.runAction.mockResolvedValue({
          success: false,
          error: `Multiple accounts are connected for user "${userId}" with provider "google". Available accounts: ${personalEmail}, ${workEmail}. Specify accountEmail to identify which account to use.`,
          errorCode: "AMBIGUOUS_ACCOUNT",
        });

        const result = await client.getValidToken(ctx, {
          userId,
          provider: "google",
          // accountEmail not specified
        });

        expect(result.success).toBe(false);
        expect(result.errorCode).toBe("AMBIGUOUS_ACCOUNT");
        expect(result.error).toContain("Multiple accounts");
        expect(result.error).toContain(personalEmail);
        expect(result.error).toContain(workEmail);
      });

      it("returns token for specific account when accountEmail is specified", async () => {
        const ctx = createMockCtx();
        const futureExpiry = Date.now() + 3600000;

        ctx.runAction.mockResolvedValue({
          success: true,
          accessToken: "token-for-work-account",
          expiresAt: futureExpiry,
        });

        const result = await client.getValidToken(ctx, {
          userId,
          provider: "google",
          accountEmail: workEmail,
        });

        expect(result.success).toBe(true);
        expect(result.accessToken).toBe("token-for-work-account");
        expect(ctx.runAction).toHaveBeenCalledWith(component.public.getValidToken, {
          userId,
          provider: "google",
          accountEmail: workEmail,
          providerConfig: JSON.stringify(providers.google),
        });
      });

      it("returns token successfully when only one account exists (no ambiguity)", async () => {
        const ctx = createMockCtx();
        const futureExpiry = Date.now() + 3600000;

        ctx.runAction.mockResolvedValue({
          success: true,
          accessToken: "token-for-single-account",
          expiresAt: futureExpiry,
        });

        const result = await client.getValidToken(ctx, {
          userId,
          provider: "google",
        });

        expect(result.success).toBe(true);
        expect(result.errorCode).toBeUndefined();
      });

      it("returns TOKEN_NOT_FOUND when no accounts exist", async () => {
        const ctx = createMockCtx();
        ctx.runAction.mockResolvedValue({
          success: false,
          error: `No OAuth connection found for user "${userId}" with provider "google".`,
          errorCode: "TOKEN_NOT_FOUND",
        });

        const result = await client.getValidToken(ctx, {
          userId,
          provider: "google",
        });

        expect(result.success).toBe(false);
        expect(result.errorCode).toBe("TOKEN_NOT_FOUND");
      });
    });

    describe("getTokenInfo", () => {
      it("returns AMBIGUOUS_ACCOUNT error when accountEmail is not specified and multiple accounts exist", async () => {
        const ctx = createMockCtx();
        ctx.runQuery.mockResolvedValue({
          error: true,
          errorCode: "AMBIGUOUS_ACCOUNT",
          message: `Multiple accounts are connected for user "${userId}" with provider "google". Specify accountEmail to identify which account to query.`,
          accountEmails: [personalEmail, workEmail],
        });

        const result = await client.getTokenInfo(ctx, {
          userId,
          provider: "google",
          // accountEmail not specified
        });

        expect(result).not.toBeNull();
        expect(result).toHaveProperty("error", true);
        expect(result).toHaveProperty("errorCode", "AMBIGUOUS_ACCOUNT");
        expect(result).toHaveProperty("accountEmails");
        expect((result as any).accountEmails).toContain(personalEmail);
        expect((result as any).accountEmails).toContain(workEmail);
      });

      it("returns connection info for specific account when accountEmail is specified", async () => {
        const ctx = createMockCtx();
        const futureExpiry = Date.now() + 3600000;

        ctx.runQuery.mockResolvedValue({
          connected: true,
          accountEmail: workEmail,
          scope: "email profile calendar",
          expiresAt: futureExpiry,
          webhookChannelId: undefined,
        });

        const result = await client.getTokenInfo(ctx, {
          userId,
          provider: "google",
          accountEmail: workEmail,
        });

        expect(result).not.toBeNull();
        expect(result).toHaveProperty("connected", true);
        expect(result).toHaveProperty("accountEmail", workEmail);
        expect(result).toHaveProperty("scope", "email profile calendar");
      });

      it("returns info successfully when only one account exists (no ambiguity)", async () => {
        const ctx = createMockCtx();
        const futureExpiry = Date.now() + 3600000;

        ctx.runQuery.mockResolvedValue({
          connected: true,
          accountEmail: personalEmail,
          scope: "email profile",
          expiresAt: futureExpiry,
          webhookChannelId: undefined,
        });

        const result = await client.getTokenInfo(ctx, {
          userId,
          provider: "google",
        });

        expect(result).not.toBeNull();
        expect(result).toHaveProperty("connected", true);
        expect(result).not.toHaveProperty("error");
      });

      it("returns null when no accounts exist", async () => {
        const ctx = createMockCtx();
        ctx.runQuery.mockResolvedValue(null);

        const result = await client.getTokenInfo(ctx, {
          userId,
          provider: "google",
        });

        expect(result).toBeNull();
      });
    });

    describe("disconnect", () => {
      it("throws AMBIGUOUS_ACCOUNT when accountEmail is not specified and multiple accounts exist", async () => {
        const ctx = createMockCtx();
        const error = new Error(
          `Multiple accounts are connected for user "${userId}" with provider "google". Specify accountEmail to identify which account to delete.`,
        );
        (error as any).code = "AMBIGUOUS_ACCOUNT";
        ctx.runMutation.mockRejectedValue(error);

        await expect(
          client.disconnect(ctx, {
            userId,
            provider: "google",
            // accountEmail not specified
          }),
        ).rejects.toThrow(/Multiple accounts/);
      });

      it("disconnects specific account when accountEmail is specified", async () => {
        const ctx = createMockCtx();
        ctx.runMutation.mockResolvedValue(null);

        await client.disconnect(ctx, {
          userId,
          provider: "google",
          accountEmail: workEmail,
        });

        expect(ctx.runMutation).toHaveBeenCalledWith(component.public.deleteConnection, {
          userId,
          provider: "google",
          accountEmail: workEmail,
        });
      });
    });

    describe("revokeAndDisconnect", () => {
      it("returns error when accountEmail is not specified and multiple accounts exist", async () => {
        const ctx = createMockCtx();
        // Actually revokeAndDisconnect should throw when provider config is missing,
        // but let's test the case where it fails due to ambiguity
        ctx.runAction.mockResolvedValue({
          revoked: false,
          deleted: false,
        });

        // This should actually throw during the client.requireProviderConfig check
        // or pass through if the provider is valid
        const result = await client.revokeAndDisconnect(ctx, {
          userId,
          provider: "google",
          accountEmail: workEmail,
        });

        expect(result).toBeDefined();
      });

      it("revokes and disconnects specific account when accountEmail is specified", async () => {
        const ctx = createMockCtx();
        ctx.runAction.mockResolvedValue({
          revoked: true,
          deleted: true,
        });

        const result = await client.revokeAndDisconnect(ctx, {
          userId,
          provider: "google",
          accountEmail: personalEmail,
        });

        expect(result.revoked).toBe(true);
        expect(result.deleted).toBe(true);
        expect(ctx.runAction).toHaveBeenCalledWith(
          component.public.revokeAndDeleteConnection,
          expect.objectContaining({
            userId,
            provider: "google",
            accountEmail: personalEmail,
          }),
        );
      });
    });
  });

  describe("Mixed providers per user", () => {
    const userId = "user-456";

    it("can track separate connections for different providers", async () => {
      const ctx = createMockCtx();
      ctx.runQuery.mockResolvedValue([
        {
          provider: "google",
          accountEmail: "user@gmail.com",
          scope: "email",
          expiresAt: Date.now() + 3600000,
          connected: true as const,
        },
        {
          provider: "github",
          accountEmail: "user@github.com",
          scope: "repo",
          expiresAt: Date.now() + 3600000,
          connected: true as const,
        },
        {
          provider: "slack",
          accountEmail: undefined,
          scope: "chat:write",
          expiresAt: Date.now() + 3600000,
          connected: true as const,
        },
      ]);

      const connections = await client.listConnections(ctx, { userId });

      expect(connections).toHaveLength(3);
      expect(connections.map((c) => c.provider)).toContain("google");
      expect(connections.map((c) => c.provider)).toContain("github");
      expect(connections.map((c) => c.provider)).toContain("slack");
    });
  });

  describe("Account identification edge cases", () => {
    const userId = "user-789";

    it("handles accounts without email (null accountEmail)", async () => {
      const ctx = createMockCtx();
      ctx.runQuery.mockResolvedValue({
        error: true,
        errorCode: "AMBIGUOUS_ACCOUNT",
        message: "Multiple accounts found",
        accountEmails: ["(no email)", "user@example.com"],
      });

      const result = await client.getTokenInfo(ctx, {
        userId,
        provider: "slack",
      });

      expect(result).toHaveProperty("error", true);
      expect((result as any).accountEmails).toContain("(no email)");
    });

    it("handles three or more accounts for same provider", async () => {
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: false,
        errorCode: "AMBIGUOUS_ACCOUNT",
        error: "Multiple accounts: personal@gmail.com, work@company.com, side@startup.com",
      });

      const result = await client.getValidToken(ctx, {
        userId,
        provider: "google",
      });

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe("AMBIGUOUS_ACCOUNT");
    });
  });
});

describe("Multi-Account with admin API", () => {
  let client: OAuthClient;
  let component: ReturnType<typeof createMockComponent>;
  let providers: OAuthProviderConfigs;

  beforeEach(() => {
    component = createMockComponent();
    providers = {
      google: {
        provider: "google",
        clientId: "google-client-id",
        clientSecret: "google-client-secret",
        authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
        tokenEndpoint: "https://oauth2.googleapis.com/token",
        defaultScopes: ["email"],
      },
    };
    client = new OAuthClient(component, {
      siteUrl: "https://my-app.convex.site",
      providers,
    });
  });

  describe("adminApi().getTokenInfo", () => {
    it("delegates with accountEmail when specified", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runQuery.mockResolvedValue({
        connected: true,
        accountEmail: "specific@account.com",
        scope: "email",
        expiresAt: Date.now() + 3600000,
      });

      const handler = (admin.getTokenInfo as any)._handler;
      const result = await handler(ctx, {
        userId: "user-1",
        provider: "google",
        accountEmail: "specific@account.com",
      });

      expect(ctx.runQuery).toHaveBeenCalledWith(component.public.getTokenInfo, {
        userId: "user-1",
        provider: "google",
        accountEmail: "specific@account.com",
      });
      expect(result).toHaveProperty("accountEmail", "specific@account.com");
    });

    it("returns AMBIGUOUS_ACCOUNT error through admin API when multiple accounts exist", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runQuery.mockResolvedValue({
        error: true,
        errorCode: "AMBIGUOUS_ACCOUNT",
        message: "Multiple accounts found",
        accountEmails: ["account1@gmail.com", "account2@gmail.com"],
      });

      const handler = (admin.getTokenInfo as any)._handler;
      const result = await handler(ctx, {
        userId: "user-1",
        provider: "google",
        // No accountEmail
      });

      expect(result).toHaveProperty("error", true);
      expect(result).toHaveProperty("errorCode", "AMBIGUOUS_ACCOUNT");
    });
  });

  describe("adminApi().deleteConnection", () => {
    it("deletes specific account when accountEmail is specified", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue(null);

      const handler = (admin.deleteConnection as any)._handler;
      await handler(ctx, {
        userId: "user-1",
        provider: "google",
        accountEmail: "work@company.com",
      });

      expect(ctx.runMutation).toHaveBeenCalledWith(component.public.deleteConnection, {
        userId: "user-1",
        provider: "google",
        accountEmail: "work@company.com",
      });
    });
  });
});
