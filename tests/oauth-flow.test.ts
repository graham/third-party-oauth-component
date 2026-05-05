import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import { OAuthClient } from "../src/client/index.js";
import type { OAuthProviderConfigs } from "../src/client/index.js";

/**
 * Integration-style tests that simulate the full OAuth flow
 * through the client class, verifying that the right component
 * functions are called in the right order with the right data.
 */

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
      updateWebhookInfo: Symbol("updateWebhookInfo"),
      getTokenByWebhookChannel: Symbol("getTokenByWebhookChannel"),
      cleanupExpiredStates: Symbol("cleanupExpiredStates"),
    },
  } as any;
}

function createMockCtx() {
  return {
    runQuery: vi.fn(),
    runMutation: vi.fn(),
    runAction: vi.fn(),
  };
}

describe("Full OAuth flow simulation", () => {
  let client: OAuthClient;
  let component: ReturnType<typeof createMockComponent>;
  let providers: OAuthProviderConfigs;

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});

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
        defaultScopes: [
          "https://www.googleapis.com/auth/calendar.readonly",
          "https://www.googleapis.com/auth/gmail.readonly",
        ],
        extraAuthParams: { access_type: "offline", prompt: "consent" },
      },
    };
    client = new OAuthClient(component, {
      siteUrl: "https://myapp.convex.site",
      afterCallbackRedirectUrl: "https://myapp.com/settings?connected={provider}",
      providers,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("step 1: providers come from app config", async () => {
    const providersList = await client.listProviders(createMockCtx());
    expect(providersList).toHaveLength(1);
    expect(providersList[0].provider).toBe("google");
  });

  it("step 2: get authorization url for a user", async () => {
    const ctx = createMockCtx();
    const expectedUrl = "https://accounts.google.com/o/oauth2/v2/auth?client_id=abc&state=xyz123";
    ctx.runMutation.mockResolvedValue(expectedUrl);

    const url = await client.getAuthorizationUrl(ctx, {
      userId: "user-42",
      provider: "google",
    });

    expect(url).toBe(expectedUrl);

    const callArgs = ctx.runMutation.mock.calls[0][1];
    expect(callArgs.userId).toBe("user-42");
    expect(callArgs.provider).toBe("google");
    expect(callArgs.providerConfig).toBe(JSON.stringify(providers.google));
    expect(callArgs.redirectUri).toBe("https://myapp.convex.site/oauth/callback");
  });

  it("step 3: handle callback - success flow", async () => {
    const ctx = createMockCtx();

    // exchangeCodeForTokens returns success
    ctx.runAction.mockResolvedValue({
      success: true,
      provider: "google",
      accountEmail: "user@gmail.com",
    });

    const request = new Request(
      "https://myapp.convex.site/oauth/callback?code=auth_code_from_google&state=csrf_state_token",
    );

    const response = await client.handleOAuthCallback(ctx, request);

    // Should redirect to the configured URL with provider substituted
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("https://myapp.com/settings?connected=google");

    // exchangeCodeForTokens should have been called with the code and state
    expect(ctx.runAction).toHaveBeenCalledWith(component.public.exchangeCodeForTokens, {
      code: "auth_code_from_google",
      state: "csrf_state_token",
    });
  });

  it("step 4: get valid token for API calls", async () => {
    const ctx = createMockCtx();
    const futureExpiry = Date.now() + 3600 * 1000;

    ctx.runAction.mockResolvedValue({
      success: true,
      accessToken: "fresh_access_token",
      expiresAt: futureExpiry,
    });

    const result = await client.getValidToken(ctx, {
      userId: "user-42",
      provider: "google",
    });

    expect(result.success).toBe(true);
    expect(result.accessToken).toBe("fresh_access_token");
    expect(result.expiresAt).toBe(futureExpiry);
    expect(ctx.runAction).toHaveBeenCalledWith(component.public.getValidToken, {
      userId: "user-42",
      provider: "google",
      providerConfig: JSON.stringify(providers.google),
    });
  });

  it("step 5: list all connections for a user", async () => {
    const ctx = createMockCtx();
    ctx.runQuery.mockResolvedValue([
      {
        provider: "google",
        accountEmail: "user@gmail.com",
        scope: "calendar.readonly gmail.readonly",
      },
    ]);

    const connections = await client.listConnections(ctx, {
      userId: "user-42",
    });

    expect(connections).toHaveLength(1);
    expect(connections[0].provider).toBe("google");
    expect(connections[0].accountEmail).toBe("user@gmail.com");
  });

  it("step 6: disconnect a provider", async () => {
    const ctx = createMockCtx();
    ctx.runMutation.mockResolvedValue(null);

    await client.disconnect(ctx, {
      userId: "user-42",
      provider: "google",
    });

    expect(ctx.runMutation).toHaveBeenCalledWith(component.public.deleteConnection, {
      userId: "user-42",
      provider: "google",
    });
  });

  describe("error scenarios", () => {
    it("callback with provider error returns structured JSON", async () => {
      const ctx = createMockCtx();
      const request = new Request(
        "https://myapp.convex.site/oauth/callback?" +
          "error=access_denied&error_description=The+user+denied+access",
      );

      const response = await client.handleOAuthCallback(ctx, request);

      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body).toEqual({
        error: "authorization_failed",
        message: "The user denied access",
        code: "CALLBACK_PROVIDER_ERROR",
      });
    });

    it("callback with missing code returns structured JSON", async () => {
      const ctx = createMockCtx();
      const request = new Request("https://myapp.convex.site/oauth/callback?state=abc");

      const response = await client.handleOAuthCallback(ctx, request);

      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body.code).toBe("CALLBACK_MISSING_PARAMS");
      expect(body.message).toContain("code");
    });

    it("callback with expired state returns structured JSON", async () => {
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: false,
        error: "Invalid or expired state token",
        errorCode: "STATE_INVALID",
      });

      const request = new Request(
        "https://myapp.convex.site/oauth/callback?code=abc&state=expired_state",
      );

      const response = await client.handleOAuthCallback(ctx, request);

      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body.error).toBe("STATE_INVALID");
    });

    it("getValidToken returns error for missing connection", async () => {
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: false,
        error: 'No OAuth connection found for user "user-1"',
        errorCode: "TOKEN_NOT_FOUND",
      });

      const result = await client.getValidToken(ctx, {
        userId: "user-1",
        provider: "google",
      });

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe("TOKEN_NOT_FOUND");
      expect(result.error).toContain("user-1");
    });

    it("getValidToken returns error for expired token without refresh", async () => {
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: false,
        error: "Token expired and no refresh token available",
        errorCode: "TOKEN_EXPIRED_NO_REFRESH",
      });

      const result = await client.getValidToken(ctx, {
        userId: "user-1",
        provider: "google",
      });

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe("TOKEN_EXPIRED_NO_REFRESH");
    });

    it("getValidToken returns error for failed refresh", async () => {
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: false,
        error: "Token refresh failed with HTTP 401",
        errorCode: "TOKEN_REFRESH_FAILED",
      });

      const result = await client.getValidToken(ctx, {
        userId: "user-1",
        provider: "google",
      });

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe("TOKEN_REFRESH_FAILED");
    });
  });
});
