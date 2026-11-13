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

function getHandler(fn: any): (...args: any[]) => any {
  const handler = fn._handler;
  if (typeof handler !== "function") {
    throw new Error(`Expected _handler to be a function, got ${typeof handler}`);
  }
  return handler;
}

describe("revokeAndDisconnect (client method)", () => {
  let client: OAuthClient;
  let component: ReturnType<typeof createMockComponent>;
  let providers: OAuthProviderConfigs;

  beforeEach(() => {
    component = createMockComponent();
    providers = {
      google: {
        provider: "google",
        clientId: "client-123",
        clientSecret: "secret-456",
        authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
        tokenEndpoint: "https://oauth2.googleapis.com/token",
        revokeEndpoint: "https://oauth2.googleapis.com/revoke",
        defaultScopes: ["email"],
      },
      github: {
        provider: "github",
        clientId: "github-id",
        clientSecret: "github-secret",
        authorizationEndpoint: "https://github.com/login/oauth/authorize",
        tokenEndpoint: "https://github.com/login/oauth/access_token",
        defaultScopes: ["repo"],
        // no revokeEndpoint
      },
    };
    client = new OAuthClient(component, {
      siteUrl: "https://my-app.convex.site",
      providers,
    });
  });

  it("delegates to revokeAndDeleteConnection action with serialized config", async () => {
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue({ revoked: true, deleted: true });

    const result = await client.revokeAndDisconnect(ctx, {
      userId: "u1",
      provider: "google",
    });

    expect(result).toEqual({ revoked: true, deleted: true });
    expect(ctx.runAction).toHaveBeenCalledWith(component.public.revokeAndDeleteConnection, {
      userId: "u1",
      provider: "google",
      providerConfig: JSON.stringify(providers.google),
    });
  });

  it("serialized config includes revokeEndpoint", async () => {
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue({ revoked: true, deleted: true });

    await client.revokeAndDisconnect(ctx, {
      userId: "u1",
      provider: "google",
    });

    const config = JSON.parse(ctx.runAction.mock.calls[0][1].providerConfig);
    expect(config.revokeEndpoint).toBe("https://oauth2.googleapis.com/revoke");
    expect(config.clientId).toBe("client-123");
    expect(config.clientSecret).toBe("secret-456");
  });

  it("works for providers without revokeEndpoint", async () => {
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue({ revoked: false, deleted: true });

    const result = await client.revokeAndDisconnect(ctx, {
      userId: "u1",
      provider: "github",
    });

    expect(result.deleted).toBe(true);
    const config = JSON.parse(ctx.runAction.mock.calls[0][1].providerConfig);
    expect(config.revokeEndpoint).toBeUndefined();
  });

  it("returns revoked=false when provider revocation fails", async () => {
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue({ revoked: false, deleted: true });

    const result = await client.revokeAndDisconnect(ctx, {
      userId: "u1",
      provider: "google",
    });

    expect(result.revoked).toBe(false);
    expect(result.deleted).toBe(true);
  });

  it("throws for unknown provider", async () => {
    const ctx = createMockCtx();

    await expect(
      client.revokeAndDisconnect(ctx, {
        userId: "u1",
        provider: "unknown",
      }),
    ).rejects.toThrow('Provider "unknown" is not defined');
  });
});

describe("adminApi().revokeAndDeleteConnection", () => {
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
        revokeEndpoint: "https://oauth2.googleapis.com/revoke",
        defaultScopes: ["email"],
      },
    };
    client = new OAuthClient(component, {
      siteUrl: "https://my-app.convex.site",
      providers,
    });
  });

  it("is registered as an action", () => {
    const admin = client.adminApi(allowAll);
    expect((admin.revokeAndDeleteConnection as any).isAction).toBe(true);
  });

  it("delegates to component action with serialized config", async () => {
    const admin = client.adminApi(allowAll);
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue({ revoked: true, deleted: true });

    const handler = getHandler(admin.revokeAndDeleteConnection);
    const result = await handler(ctx, { userId: "u1", provider: "google" });

    expect(ctx.runAction).toHaveBeenCalledWith(component.public.revokeAndDeleteConnection, {
      userId: "u1",
      provider: "google",
      providerConfig: JSON.stringify(providers.google),
    });
    expect(result).toEqual({ revoked: true, deleted: true });
  });

  it("throws for unknown provider", async () => {
    const admin = client.adminApi(allowAll);
    const ctx = createMockCtx();

    const handler = getHandler(admin.revokeAndDeleteConnection);
    await expect(handler(ctx, { userId: "u1", provider: "slack" })).rejects.toThrow(
      'Provider "slack" is not defined',
    );
  });

  it("passes through revoked=false result from component", async () => {
    const admin = client.adminApi(allowAll);
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue({ revoked: false, deleted: true });

    const handler = getHandler(admin.revokeAndDeleteConnection);
    const result = await handler(ctx, { userId: "u1", provider: "google" });

    expect(result.revoked).toBe(false);
    expect(result.deleted).toBe(true);
  });

  it("passes through AMBIGUOUS_ACCOUNT result shape from component", async () => {
    const admin = client.adminApi(allowAll);
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue({
      revoked: false,
      deleted: false,
      error: "Multiple accounts are connected",
      errorCode: "AMBIGUOUS_ACCOUNT",
      accountEmails: ["a@gmail.com", "b@gmail.com"],
    });

    const handler = getHandler(admin.revokeAndDeleteConnection);
    const result = await handler(ctx, { userId: "u1", provider: "google" });

    expect(result).toMatchObject({
      revoked: false,
      deleted: false,
      errorCode: "AMBIGUOUS_ACCOUNT",
      accountEmails: ["a@gmail.com", "b@gmail.com"],
    });
  });

  it("passes through REVOKE_FAILED result shape from component", async () => {
    const admin = client.adminApi(allowAll);
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue({
      revoked: false,
      deleted: true,
      error: "Revocation of access_token failed: HTTP 502",
      errorCode: "REVOKE_FAILED",
    });

    const handler = getHandler(admin.revokeAndDeleteConnection);
    const result = await handler(ctx, { userId: "u1", provider: "google" });

    expect(result).toMatchObject({
      revoked: false,
      deleted: true,
      errorCode: "REVOKE_FAILED",
    });
    expect(result.error).toContain("502");
  });
});
