import { describe, it, expect, vi, beforeEach } from "vitest";

import { OAuthClient } from "../src/client/index.js";
import type { OAuthProviderConfigs } from "../src/client/index.js";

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

/**
 * The Convex generic function builders (queryGeneric, mutationGeneric,
 * actionGeneric) return callable functions with the handler stored at
 * `_handler`. We extract and invoke it to test the delegation logic.
 */
function getHandler(fn: any): (...args: any[]) => any {
  // queryGeneric/mutationGeneric/actionGeneric store the handler on _handler
  const handler = fn._handler;
  if (typeof handler !== "function") {
    throw new Error(
      `Expected _handler to be a function, got ${typeof handler}. Keys: ${Object.keys(fn).join(", ")}`,
    );
  }
  return handler;
}

describe("OAuthClient.adminApi", () => {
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
        defaultScopes: ["email"],
      },
      github: {
        provider: "github",
        clientId: "github-client-id",
        clientSecret: "github-client-secret",
        authorizationEndpoint: "https://github.com/login/oauth/authorize",
        tokenEndpoint: "https://github.com/login/oauth/access_token",
        refreshEndpoint: "https://github.com/login/oauth/access_token",
        defaultScopes: ["repo"],
      },
    };
    client = new OAuthClient(component, {
      siteUrl: "https://my-app.convex.site",
      providers,
    });
  });

  it("returns all expected function keys", () => {
    const admin = client.adminApi(allowAll);
    expect(Object.keys(admin).sort()).toEqual([
      "checkProviderHealth",
      "cleanupExpiredStates",
      "deleteConnection",
      "getAuthorizationUrl",
      "getProvider",
      "getProviderStats",
      "getTokenInfo",
      "listAllConnections",
      "listAllConnectionsPaginated",
      "listProviders",
      "refreshToken",
      "registerProvider",
      "removeProvider",
      "revokeAndDeleteConnection",
      "testProviderApi",
    ]);
  });

  it("returns registered Convex functions with _handler", () => {
    const admin = client.adminApi(allowAll);
    for (const value of Object.values(admin)) {
      expect(typeof (value as any)._handler).toBe("function");
    }
  });

  it("returns queries with isQuery flag", () => {
    const admin = client.adminApi(allowAll);
    expect((admin.listProviders as any).isQuery).toBe(true);
    expect((admin.listAllConnections as any).isQuery).toBe(true);
    expect((admin.getProviderStats as any).isQuery).toBe(true);
    expect((admin.getTokenInfo as any).isQuery).toBe(true);
  });

  it("returns mutations with isMutation flag", () => {
    const admin = client.adminApi(allowAll);
    expect((admin.registerProvider as any).isMutation).toBe(true);
    expect((admin.removeProvider as any).isMutation).toBe(true);
    expect((admin.deleteConnection as any).isMutation).toBe(true);
    expect((admin.cleanupExpiredStates as any).isMutation).toBe(true);
  });

  it("returns actions with isAction flag", () => {
    const admin = client.adminApi(allowAll);
    expect((admin.checkProviderHealth as any).isAction).toBe(true);
    expect((admin.revokeAndDeleteConnection as any).isAction).toBe(true);
  });

  describe("listProviders handler", () => {
    it("returns providers from config", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();

      const handler = getHandler(admin.listProviders);
      const result = await handler(ctx, {});

      expect(ctx.runQuery).not.toHaveBeenCalled();
      expect(result).toEqual([
        {
          provider: "google",
          authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
          tokenEndpoint: "https://oauth2.googleapis.com/token",
          refreshEndpoint: "https://oauth2.googleapis.com/token",
          revokeEndpoint: "https://oauth2.googleapis.com/revoke",
          defaultScopes: ["email"],
          usePKCE: undefined,
        },
        {
          provider: "github",
          authorizationEndpoint: "https://github.com/login/oauth/authorize",
          tokenEndpoint: "https://github.com/login/oauth/access_token",
          refreshEndpoint: "https://github.com/login/oauth/access_token",
          revokeEndpoint: undefined,
          defaultScopes: ["repo"],
          usePKCE: undefined,
        },
      ]);
    });
  });

  describe("listAllConnections handler", () => {
    it("passes provider filter argument", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runQuery.mockResolvedValue([]);

      const handler = getHandler(admin.listAllConnections);
      await handler(ctx, { provider: "google" });

      expect(ctx.runQuery).toHaveBeenCalledWith(component.public.listAllConnections, {
        provider: "google",
      });
    });

    it("passes undefined provider when not filtered", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runQuery.mockResolvedValue([]);

      const handler = getHandler(admin.listAllConnections);
      await handler(ctx, {});

      expect(ctx.runQuery).toHaveBeenCalledWith(component.public.listAllConnections, {
        provider: undefined,
      });
    });
  });

  describe("getProviderStats handler", () => {
    it("merges token stats onto configured providers", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      const stats = [
        { provider: "google", totalConnections: 5, expiredCount: 1, withRefreshToken: 4 },
      ];
      ctx.runQuery.mockResolvedValue(stats);

      const handler = getHandler(admin.getProviderStats);
      const result = await handler(ctx, {});

      expect(ctx.runQuery).toHaveBeenCalledWith(component.public.getProviderStats, {});
      expect(result).toEqual([
        { provider: "google", totalConnections: 5, expiredCount: 1, withRefreshToken: 4 },
        { provider: "github", totalConnections: 0, expiredCount: 0, withRefreshToken: 0 },
      ]);
    });
  });

  describe("getTokenInfo handler", () => {
    it("delegates with userId and provider", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runQuery.mockResolvedValue({ connected: true, scope: "email" });

      const handler = getHandler(admin.getTokenInfo);
      await handler(ctx, { userId: "u1", provider: "google" });

      expect(ctx.runQuery).toHaveBeenCalledWith(component.public.getTokenInfo, {
        userId: "u1",
        provider: "google",
      });
    });
  });

  describe("getProvider handler", () => {
    it("returns refresh and revoke endpoints from config", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      const handler = getHandler(admin.getProvider);

      const result = await handler(ctx, { provider: "google" });

      expect(result).toMatchObject({
        provider: "google",
        tokenEndpoint: "https://oauth2.googleapis.com/token",
        refreshEndpoint: "https://oauth2.googleapis.com/token",
        revokeEndpoint: "https://oauth2.googleapis.com/revoke",
      });
    });
  });

  describe("registerProvider handler", () => {
    it("throws because providers are config-managed", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();

      const args = {
        provider: "google",
        clientId: "id",
        clientSecret: "secret",
        authorizationEndpoint: "https://auth.example.com",
        tokenEndpoint: "https://token.example.com",
        defaultScopes: ["email"],
      };

      const handler = getHandler(admin.registerProvider);
      await expect(handler(ctx, args)).rejects.toThrow("config-managed");
    });
  });

  describe("removeProvider handler", () => {
    it("delegates to component.public.removeProvider", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue(null);

      const handler = getHandler(admin.removeProvider);
      await handler(ctx, { provider: "google" });

      expect(ctx.runMutation).toHaveBeenCalledWith(component.public.removeProvider, {
        provider: "google",
      });
    });
  });

  describe("deleteConnection handler", () => {
    it("delegates with userId and provider", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue(null);

      const handler = getHandler(admin.deleteConnection);
      await handler(ctx, { userId: "u1", provider: "google" });

      expect(ctx.runMutation).toHaveBeenCalledWith(component.public.deleteConnection, {
        userId: "u1",
        provider: "google",
      });
    });
  });

  describe("cleanupExpiredStates handler", () => {
    it("delegates to component.public.cleanupExpiredStates", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue(3);

      const handler = getHandler(admin.cleanupExpiredStates);
      const result = await handler(ctx, {});

      expect(ctx.runMutation).toHaveBeenCalledWith(component.public.cleanupExpiredStates, {});
      expect(result).toBe(3);
    });
  });

  describe("getAuthorizationUrl handler", () => {
    it("serializes provider config and delegates to component", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue("https://accounts.google.com/o/oauth2/v2/auth?foo=bar");

      const handler = getHandler(admin.getAuthorizationUrl);
      const result = await handler(ctx, {
        userId: "u1",
        provider: "google",
        redirectUri: "https://my-app.convex.site/oauth/callback",
      });

      expect(result).toBe("https://accounts.google.com/o/oauth2/v2/auth?foo=bar");
      expect(ctx.runMutation).toHaveBeenCalledWith(
        component.public.getAuthorizationUrl,
        expect.objectContaining({
          userId: "u1",
          provider: "google",
          redirectUri: "https://my-app.convex.site/oauth/callback",
        }),
      );
      const passedConfig = ctx.runMutation.mock.calls[0][1].providerConfig;
      expect(JSON.parse(passedConfig)).toMatchObject({ provider: "google" });
    });

    it("throws when provider is not in app config", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      const handler = getHandler(admin.getAuthorizationUrl);
      await expect(
        handler(ctx, {
          userId: "u1",
          provider: "nonexistent",
          redirectUri: "https://my-app.convex.site/oauth/callback",
        }),
      ).rejects.toThrow(/not defined in app config/);
    });
  });

  describe("authorization", () => {
    it("rejects every admin function when authorize returns false", async () => {
      const authorize = vi.fn(async () => false);
      const admin = client.adminApi({ authorize });
      const ctx = createMockCtx();

      for (const [name, fn] of Object.entries(admin)) {
        await expect(getHandler(fn)(ctx, {}), name).rejects.toThrow(/Unauthorized/);
        expect(authorize).toHaveBeenLastCalledWith(ctx, { operation: name });
      }
      expect(ctx.runQuery).not.toHaveBeenCalled();
      expect(ctx.runMutation).not.toHaveBeenCalled();
      expect(ctx.runAction).not.toHaveBeenCalled();
    });

    it("propagates errors thrown by authorize", async () => {
      const admin = client.adminApi({
        authorize: async () => {
          throw new Error("not an admin");
        },
      });
      await expect(getHandler(admin.refreshToken)(createMockCtx(), {})).rejects.toThrow(
        "not an admin",
      );
    });

    it("masks the client secret in getProvider", async () => {
      const admin = client.adminApi(allowAll);
      const result = await getHandler(admin.getProvider)(createMockCtx(), { provider: "google" });
      expect(result.clientSecret).toBe("****cret");
      expect(JSON.stringify(result)).not.toContain("google-client-secret");
    });

    it("rejects a getAuthorizationUrl redirectUri that is not the app callback", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      await expect(
        getHandler(admin.getAuthorizationUrl)(ctx, {
          userId: "u1",
          provider: "google",
          redirectUri: "https://attacker.example/steal",
        }),
      ).rejects.toThrow(/does not match/);
      expect(ctx.runMutation).not.toHaveBeenCalled();
    });
  });

  describe("refreshToken handler", () => {
    it("serializes provider config and delegates to getValidToken", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: true,
        accessToken: "new_token",
        expiresAt: 9999999999,
      });

      const handler = getHandler(admin.refreshToken);
      const result = await handler(ctx, {
        userId: "u1",
        provider: "google",
        accountEmail: "user@gmail.com",
      });

      expect(result).toEqual({ success: true, accessToken: "new_token", expiresAt: 9999999999 });
      expect(ctx.runAction).toHaveBeenCalledWith(
        component.public.getValidToken,
        expect.objectContaining({
          userId: "u1",
          provider: "google",
          accountEmail: "user@gmail.com",
        }),
      );
      const passedConfig = ctx.runAction.mock.calls[0][1].providerConfig;
      expect(JSON.parse(passedConfig)).toMatchObject({ provider: "google" });
    });

    it("propagates error-shaped results without throwing", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: false,
        error: "Token not found",
        errorCode: "TOKEN_NOT_FOUND",
      });

      const handler = getHandler(admin.refreshToken);
      const result = await handler(ctx, { userId: "u1", provider: "google" });
      expect(result.success).toBe(false);
      expect(result.errorCode).toBe("TOKEN_NOT_FOUND");
    });

    it("throws when provider is not in app config", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      const handler = getHandler(admin.refreshToken);
      await expect(handler(ctx, { userId: "u1", provider: "ghost" })).rejects.toThrow(
        /not defined in app config/,
      );
    });
  });

  describe("revokeAndDeleteConnection handler", () => {
    it("serializes provider config and delegates to component action", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({ revoked: true });

      const handler = getHandler(admin.revokeAndDeleteConnection);
      await handler(ctx, {
        userId: "u1",
        provider: "google",
        accountEmail: "user@gmail.com",
      });

      expect(ctx.runAction).toHaveBeenCalledWith(
        component.public.revokeAndDeleteConnection,
        expect.objectContaining({
          userId: "u1",
          provider: "google",
          accountEmail: "user@gmail.com",
        }),
      );
    });

    it("throws when provider is not in app config", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      const handler = getHandler(admin.revokeAndDeleteConnection);
      await expect(handler(ctx, { userId: "u1", provider: "ghost" })).rejects.toThrow(
        /not defined in app config/,
      );
    });
  });

  describe("testProviderApi handler", () => {
    it("serializes provider config and delegates for userinfo test", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({ success: true, data: { email: "user@gmail.com" } });

      const handler = getHandler(admin.testProviderApi);
      const result = await handler(ctx, {
        userId: "u1",
        provider: "google",
        test: "userinfo",
      });

      expect(result).toEqual({ success: true, data: { email: "user@gmail.com" } });
      expect(ctx.runAction).toHaveBeenCalledWith(
        component.public.testProviderApi,
        expect.objectContaining({
          userId: "u1",
          provider: "google",
          test: "userinfo",
        }),
      );
      const passedConfig = ctx.runAction.mock.calls[0][1].providerConfig;
      expect(JSON.parse(passedConfig)).toMatchObject({ provider: "google" });
    });

    it("forwards testConfig for config-driven API tests", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({ success: true, data: [] });

      const handler = getHandler(admin.testProviderApi);
      const testConfig = {
        method: "POST",
        url: "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
        bodyTemplate: '{"raw":"{{encoded_email}}"}',
        fieldValues: { encoded_email: "base64data" },
      };
      await handler(ctx, {
        userId: "u1",
        provider: "google",
        test: "custom",
        testConfig,
      });

      const callArgs = ctx.runAction.mock.calls[0][1];
      expect(callArgs.testConfig).toEqual(testConfig);
    });

    it("propagates failure results without throwing", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: false,
        error: "UserInfo request failed with HTTP 401",
      });

      const handler = getHandler(admin.testProviderApi);
      const result = await handler(ctx, {
        userId: "u1",
        provider: "google",
        test: "userinfo",
      });
      expect(result.success).toBe(false);
      expect(result.error).toContain("401");
    });

    it("throws when provider is not in app config", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      const handler = getHandler(admin.testProviderApi);
      await expect(
        handler(ctx, { userId: "u1", provider: "ghost", test: "userinfo" }),
      ).rejects.toThrow(/not defined in app config/);
    });
  });

  describe("checkProviderHealth handler", () => {
    it("delegates with optional provider", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      const results = [{ provider: "google", status: "ok", checks: [] }];
      ctx.runAction.mockResolvedValue(results);

      const handler = getHandler(admin.checkProviderHealth);
      const result = await handler(ctx, { provider: "google" });

      expect(ctx.runAction).toHaveBeenCalledWith(component.public.checkProviderHealth, {
        provider: "google",
        providerConfigs: JSON.stringify(providers),
      });
      expect(result).toEqual(results);
    });

    it("passes undefined provider for checking all", async () => {
      const admin = client.adminApi(allowAll);
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue([]);

      const handler = getHandler(admin.checkProviderHealth);
      await handler(ctx, {});

      expect(ctx.runAction).toHaveBeenCalledWith(component.public.checkProviderHealth, {
        provider: undefined,
        providerConfigs: JSON.stringify(providers),
      });
    });
  });
});

describe("OAuthClient.listAllConnectionsPaginated", () => {
  it("delegates to component.public.listAllConnectionsPaginated with paginationOpts", async () => {
    const component = createMockComponent();
    const client = new OAuthClient(component, { siteUrl: "https://test.convex.site" });
    const ctx = createMockCtx();
    ctx.runQuery.mockResolvedValue({ page: [], isDone: true, continueCursor: "" });

    await client.listAllConnectionsPaginated(ctx, {
      paginationOpts: { numItems: 25, cursor: null },
    });

    expect(ctx.runQuery).toHaveBeenCalledWith(component.public.listAllConnectionsPaginated, {
      paginationOpts: { numItems: 25, cursor: null },
    });
  });

  it("passes through the page of results", async () => {
    const component = createMockComponent();
    const client = new OAuthClient(component, { siteUrl: "https://test.convex.site" });
    const ctx = createMockCtx();
    const page = [
      {
        userId: "u1",
        provider: "google",
        scope: "email",
        expiresAt: 9_999_999,
        hasRefreshToken: true,
      },
      {
        userId: "u2",
        provider: "google",
        scope: "email",
        expiresAt: 9_999_999,
        hasRefreshToken: false,
      },
    ];
    ctx.runQuery.mockResolvedValue({ page, isDone: false, continueCursor: "cursor-abc" });

    const result = await client.listAllConnectionsPaginated(ctx, {
      paginationOpts: { numItems: 2, cursor: null },
    });

    expect(result.page).toHaveLength(2);
    expect(result.continueCursor).toBe("cursor-abc");
    expect(result.isDone).toBe(false);
  });

  it("passes through a continuation cursor", async () => {
    const component = createMockComponent();
    const client = new OAuthClient(component, { siteUrl: "https://test.convex.site" });
    const ctx = createMockCtx();
    ctx.runQuery.mockResolvedValue({ page: [], isDone: true, continueCursor: "" });

    await client.listAllConnectionsPaginated(ctx, {
      paginationOpts: { numItems: 10, cursor: "prev-cursor" },
    });

    const passed = ctx.runQuery.mock.calls[0][1];
    expect(passed.paginationOpts.cursor).toBe("prev-cursor");
  });
});

describe("adminApi().listAllConnectionsPaginated", () => {
  it("is registered as a query", () => {
    const component = createMockComponent();
    const client = new OAuthClient(component, { siteUrl: "https://test.convex.site" });
    const admin = client.adminApi(allowAll);
    expect((admin.listAllConnectionsPaginated as any).isQuery).toBe(true);
  });

  it("delegates to component with paginationOpts", async () => {
    const component = createMockComponent();
    const client = new OAuthClient(component, { siteUrl: "https://test.convex.site" });
    const admin = client.adminApi(allowAll);
    const ctx = createMockCtx();
    ctx.runQuery.mockResolvedValue({ page: [], isDone: true, continueCursor: "" });

    const handler = getHandler(admin.listAllConnectionsPaginated);
    await handler(ctx, { paginationOpts: { numItems: 50, cursor: null } });

    expect(ctx.runQuery).toHaveBeenCalledWith(component.public.listAllConnectionsPaginated, {
      paginationOpts: { numItems: 50, cursor: null },
    });
  });
});

describe("OAuthClient.listAllConnections", () => {
  it("delegates to component.public.listAllConnections", async () => {
    const component = createMockComponent();
    const client = new OAuthClient(component, { siteUrl: "https://test.convex.site" });
    const ctx = createMockCtx();
    ctx.runQuery.mockResolvedValue([]);

    await client.listAllConnections(ctx, { provider: "google" });

    expect(ctx.runQuery).toHaveBeenCalledWith(component.public.listAllConnections, {
      provider: "google",
    });
  });

  it("passes undefined provider when not specified", async () => {
    const component = createMockComponent();
    const client = new OAuthClient(component, { siteUrl: "https://test.convex.site" });
    const ctx = createMockCtx();
    ctx.runQuery.mockResolvedValue([]);

    await client.listAllConnections(ctx);

    expect(ctx.runQuery).toHaveBeenCalledWith(component.public.listAllConnections, {
      provider: undefined,
    });
  });
});

describe("OAuthClient.getProviderStats", () => {
  it("delegates to component.public.getProviderStats", async () => {
    const component = createMockComponent();
    const client = new OAuthClient(component, { siteUrl: "https://test.convex.site" });
    const ctx = createMockCtx();
    ctx.runQuery.mockResolvedValue([]);

    await client.getProviderStats(ctx);

    expect(ctx.runQuery).toHaveBeenCalledWith(component.public.getProviderStats, {});
  });
});
