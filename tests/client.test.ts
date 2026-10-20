import { describe, it, expect, vi, beforeEach } from "vitest";

import { OAuthClient } from "../src/client/index.js";
import type { OAuthProviderConfigs } from "../src/client/index.js";

// Mock component API -- we track all calls to runQuery/runMutation/runAction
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
      updateWebhookCursor: Symbol("updateWebhookCursor"),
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

describe("OAuthClient", () => {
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
        refreshEndpoint: "https://oauth2.googleapis.com/token",
        revokeEndpoint: "https://oauth2.googleapis.com/revoke",
        userInfoEndpoint: "https://openidconnect.googleapis.com/v1/userinfo",
        defaultScopes: ["email", "calendar.readonly"],
        extraAuthParams: { access_type: "offline", prompt: "consent" },
        usePKCE: true,
      },
      github: {
        provider: "github",
        clientId: "github-id",
        clientSecret: "github-secret",
        authorizationEndpoint: "https://github.com/login/oauth/authorize",
        tokenEndpoint: "https://github.com/login/oauth/access_token",
        refreshEndpoint: "https://github.com/login/oauth/access_token",
        defaultScopes: ["repo"],
      },
    };
    client = new OAuthClient(component, {
      siteUrl: "https://my-app.convex.site",
      callbackPath: "/oauth/callback",
      afterCallbackRedirectUrl: "https://myapp.com/connected/{provider}",
      providers,
    });
  });

  describe("constructor", () => {
    it("stores component and options", () => {
      expect(client.component).toBe(component);
      expect(client.options.siteUrl).toBe("https://my-app.convex.site");
    });

    describe("afterCallbackRedirectUrl validation", () => {
      const validValues = [
        "/",
        "/settings",
        "/settings?connected=1",
        "https://myapp.com/connected/{provider}",
        "https://myapp.com/settings?connected={provider}",
        "http://localhost:3000/",
      ];
      for (const value of validValues) {
        it(`accepts ${JSON.stringify(value)}`, () => {
          const c = new OAuthClient(component, {
            siteUrl: "https://example.convex.site",
            afterCallbackRedirectUrl: value,
            providers,
          });
          expect(c.options.afterCallbackRedirectUrl).toBe(value);
        });
      }

      const invalidValues = [
        "//evil.com/phish",
        "javascript:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "vbscript:msgbox(1)",
        "file:///etc/passwd",
        "ftp://example.com",
        "not a url",
      ];
      for (const value of invalidValues) {
        it(`rejects ${JSON.stringify(value)}`, () => {
          expect(
            () =>
              new OAuthClient(component, {
                siteUrl: "https://example.convex.site",
                afterCallbackRedirectUrl: value,
                providers,
              }),
          ).toThrow(/not a safe redirect target/);
        });
      }

      it("allows undefined (falls back to siteUrl at redirect time)", () => {
        const c = new OAuthClient(component, {
          siteUrl: "https://example.convex.site",
          providers,
        });
        expect(c.options.afterCallbackRedirectUrl).toBeUndefined();
      });
    });

    it("defaults callbackPath to /oauth/callback", async () => {
      const c = new OAuthClient(component, {
        siteUrl: "https://example.convex.site",
        providers,
      });
      // Verify via getAuthorizationUrl passing the right redirectUri
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue("https://auth.example.com/...");

      await c.getAuthorizationUrl(ctx, {
        userId: "user1",
        provider: "google",
      });

      expect(ctx.runMutation).toHaveBeenCalledWith(
        component.public.getAuthorizationUrl,
        expect.objectContaining({
          redirectUri: "https://example.convex.site/oauth/callback",
        }),
      );
    });
  });

  describe("registerProvider", () => {
    it("throws because providers are config-managed", async () => {
      const ctx = createMockCtx();

      await expect(
        client.registerProvider(ctx, {
          provider: "google",
          clientId: "client-123",
          clientSecret: "secret-456",
          authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
          tokenEndpoint: "https://oauth2.googleapis.com/token",
          defaultScopes: ["email", "calendar.readonly"],
        }),
      ).rejects.toThrow("no longer supported");
    });
  });

  describe("getAuthorizationUrl", () => {
    it("passes userId, provider, redirectUri correctly", async () => {
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue("https://accounts.google.com/o/oauth2/v2/auth?...");

      const url = await client.getAuthorizationUrl(ctx, {
        userId: "user-abc",
        provider: "google",
        scopes: ["email"],
        metadata: { returnTo: "/dashboard" },
      });

      expect(url).toBe("https://accounts.google.com/o/oauth2/v2/auth?...");
      expect(ctx.runMutation).toHaveBeenCalledWith(component.public.getAuthorizationUrl, {
        userId: "user-abc",
        provider: "google",
        providerConfig: JSON.stringify(providers.google),
        scopes: ["email"],
        redirectUri: "https://my-app.convex.site/oauth/callback",
        metadata: JSON.stringify({ returnTo: "/dashboard" }),
        extraParams: undefined,
      });
    });

    it("passes undefined for optional fields when not provided", async () => {
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue("https://...");

      await client.getAuthorizationUrl(ctx, {
        userId: "user-1",
        provider: "google",
      });

      expect(ctx.runMutation).toHaveBeenCalledWith(component.public.getAuthorizationUrl, {
        userId: "user-1",
        provider: "google",
        providerConfig: JSON.stringify(providers.google),
        scopes: undefined,
        redirectUri: "https://my-app.convex.site/oauth/callback",
        metadata: undefined,
        extraParams: undefined,
      });
    });

    it("passes extraParams as JSON for Google-specific options", async () => {
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue("https://accounts.google.com/...");

      await client.getAuthorizationUrl(ctx, {
        userId: "user-1",
        provider: "google",
        extraParams: {
          login_hint: "user@example.com",
          prompt: "consent",
          hd: "example.com",
          include_granted_scopes: "true",
        },
      });

      const callArgs = ctx.runMutation.mock.calls[0][1];
      const parsed = JSON.parse(callArgs.extraParams);
      expect(parsed).toEqual({
        login_hint: "user@example.com",
        prompt: "consent",
        hd: "example.com",
        include_granted_scopes: "true",
      });
    });

    it("per-request extraParams are separate from provider-level extraAuthParams", async () => {
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue("https://...");

      // extraParams here are per-request, extraAuthParams are set via registerProvider
      await client.getAuthorizationUrl(ctx, {
        userId: "user-1",
        provider: "google",
        extraParams: { prompt: "select_account" },
      });

      const callArgs = ctx.runMutation.mock.calls[0][1];
      expect(callArgs.extraParams).toBe(JSON.stringify({ prompt: "select_account" }));
    });
  });

  describe("getValidToken", () => {
    it("delegates to getValidToken action", async () => {
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: true,
        accessToken: "at_123",
        expiresAt: 1234567890,
      });

      const result = await client.getValidToken(ctx, {
        userId: "u1",
        provider: "google",
      });

      expect(result).toEqual({
        success: true,
        accessToken: "at_123",
        expiresAt: 1234567890,
      });
      expect(ctx.runAction).toHaveBeenCalledWith(component.public.getValidToken, {
        userId: "u1",
        provider: "google",
        providerConfig: JSON.stringify(providers.google),
      });
      expect(JSON.parse(ctx.runAction.mock.calls[0][1].providerConfig)).toMatchObject({
        refreshEndpoint: "https://oauth2.googleapis.com/token",
        revokeEndpoint: "https://oauth2.googleapis.com/revoke",
      });
    });

    it("returns error result without throwing", async () => {
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: false,
        error: "Token not found",
        errorCode: "TOKEN_NOT_FOUND",
      });

      const result = await client.getValidToken(ctx, {
        userId: "u1",
        provider: "google",
      });

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe("TOKEN_NOT_FOUND");
    });
  });

  describe("listConnections", () => {
    it("returns all connections for a user", async () => {
      const ctx = createMockCtx();
      ctx.runQuery.mockResolvedValue([
        { provider: "google", accountEmail: "a@b.com", scope: "email" },
        { provider: "github", scope: "repo" },
      ]);

      const result = await client.listConnections(ctx, { userId: "u1" });

      expect(result).toHaveLength(2);
      expect(result[0].provider).toBe("google");
      expect(result[1].provider).toBe("github");
    });
  });

  describe("getTokenInfo", () => {
    it("returns connection info", async () => {
      const ctx = createMockCtx();
      ctx.runQuery.mockResolvedValue({
        connected: true,
        accountEmail: "user@gmail.com",
        scope: "email calendar.readonly",
        expiresAt: 9999999999999,
      });

      const result = await client.getTokenInfo(ctx, {
        userId: "u1",
        provider: "google",
      });

      expect(result?.connected).toBe(true);
      expect(result?.accountEmail).toBe("user@gmail.com");
    });

    it("returns null when not connected", async () => {
      const ctx = createMockCtx();
      ctx.runQuery.mockResolvedValue(null);

      const result = await client.getTokenInfo(ctx, {
        userId: "u1",
        provider: "google",
      });

      expect(result).toBeNull();
    });
  });

  describe("disconnect", () => {
    it("calls deleteConnection mutation", async () => {
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue(null);

      await client.disconnect(ctx, { userId: "u1", provider: "google" });

      expect(ctx.runMutation).toHaveBeenCalledWith(component.public.deleteConnection, {
        userId: "u1",
        provider: "google",
      });
    });
  });

  describe("handleOAuthCallback", () => {
    it("returns 400 JSON when provider returns error", async () => {
      const ctx = createMockCtx();
      const request = new Request(
        "https://my-app.convex.site/oauth/callback?error=access_denied&error_description=User+denied",
      );

      const response = await client.handleOAuthCallback(ctx, request);

      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body.code).toBe("CALLBACK_PROVIDER_ERROR");
      expect(body.message).toContain("User denied");
    });

    it("returns 400 JSON when code or state is missing", async () => {
      const ctx = createMockCtx();
      const request = new Request("https://my-app.convex.site/oauth/callback?code=abc");

      const response = await client.handleOAuthCallback(ctx, request);

      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body.code).toBe("CALLBACK_MISSING_PARAMS");
      expect(body.message).toContain("state");
    });

    it("returns 400 when exchangeCodeForTokens fails", async () => {
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: false,
        error: "State expired",
        errorCode: "STATE_INVALID",
      });

      const request = new Request(
        "https://my-app.convex.site/oauth/callback?code=authcode&state=statetoken",
      );

      const response = await client.handleOAuthCallback(ctx, request);

      expect(response.status).toBe(400);
      const body = await response.json();
      expect(body.error).toBe("STATE_INVALID");
    });

    it("redirects on success with provider substitution", async () => {
      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: true,
        provider: "google",
        accountEmail: "user@gmail.com",
      });

      const request = new Request(
        "https://my-app.convex.site/oauth/callback?code=authcode&state=statetoken",
      );

      const response = await client.handleOAuthCallback(ctx, request);

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe("https://myapp.com/connected/google");
    });

    it("redirects to / when no afterCallbackRedirectUrl configured", async () => {
      const minimalClient = new OAuthClient(component, {
        siteUrl: "https://test.convex.site",
      });

      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({
        success: true,
        provider: "google",
      });

      const request = new Request("https://test.convex.site/oauth/callback?code=abc&state=xyz");

      const response = await minimalClient.handleOAuthCallback(ctx, request);

      expect(response.status).toBe(302);
      // Falls back to siteUrl when no afterCallbackRedirectUrl is configured
      // Response.redirect normalizes the URL (may add trailing slash)
      expect(response.headers.get("location")).toBe("https://test.convex.site/");
    });
  });

  describe("webhook support", () => {
    it("delegates updateWebhookInfo to mutation", async () => {
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue(null);

      await client.updateWebhookInfo(ctx, {
        userId: "u1",
        provider: "google",
        webhookChannelId: "ch-123",
        webhookExpiration: 9999999,
      });

      expect(ctx.runMutation).toHaveBeenCalledWith(component.public.updateWebhookInfo, {
        userId: "u1",
        provider: "google",
        webhookChannelId: "ch-123",
        webhookExpiration: 9999999,
      });
    });

    it("delegates getTokenByWebhookChannel to query", async () => {
      const ctx = createMockCtx();
      ctx.runQuery.mockResolvedValue({
        userId: "u1",
        provider: "google",
      });

      const result = await client.getTokenByWebhookChannel(ctx, {
        webhookChannelId: "ch-123",
      });

      expect(result).toEqual({ userId: "u1", provider: "google" });
    });

    it("delegates updateWebhookCursor to mutation", async () => {
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue(null);

      await client.updateWebhookCursor(ctx, {
        userId: "u1",
        provider: "google",
        webhookCursor: "history-9876543210",
      });

      expect(ctx.runMutation).toHaveBeenCalledWith(component.public.updateWebhookCursor, {
        userId: "u1",
        provider: "google",
        webhookCursor: "history-9876543210",
      });
    });

    it("delegates updateWebhookCursor to mutation with accountEmail", async () => {
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue(null);

      await client.updateWebhookCursor(ctx, {
        userId: "u1",
        provider: "google",
        accountEmail: "work@company.com",
        webhookCursor: "history-42",
      });

      expect(ctx.runMutation).toHaveBeenCalledWith(component.public.updateWebhookCursor, {
        userId: "u1",
        provider: "google",
        accountEmail: "work@company.com",
        webhookCursor: "history-42",
      });
    });

    it("getTokenByWebhookChannel result includes webhookCursor when present", async () => {
      const ctx = createMockCtx();
      ctx.runQuery.mockResolvedValue({
        userId: "u1",
        provider: "google",
        webhookCursor: "history-9876543210",
      });

      const result = await client.getTokenByWebhookChannel(ctx, {
        webhookChannelId: "ch-123",
      });

      expect(result).toEqual({
        userId: "u1",
        provider: "google",
        webhookCursor: "history-9876543210",
      });
    });
  });

  describe("rate limit hook", () => {
    it("allows getAuthorizationUrl when check returns true", async () => {
      const check = vi.fn().mockResolvedValue(true);
      const c = new OAuthClient(component, {
        siteUrl: "https://my-app.convex.site",
        providers,
        rateLimit: { check },
      });

      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue("https://auth.google.com/oauth/...");

      await c.getAuthorizationUrl(ctx, { userId: "u1", provider: "google" });

      expect(check).toHaveBeenCalledWith(
        ctx,
        expect.objectContaining({ userId: "u1", provider: "google", operation: "authorizationUrl" }),
      );
      expect(ctx.runMutation).toHaveBeenCalled();
    });

    it("rejects getAuthorizationUrl when check returns false", async () => {
      const check = vi.fn().mockResolvedValue(false);
      const c = new OAuthClient(component, {
        siteUrl: "https://my-app.convex.site",
        providers,
        rateLimit: { check },
      });

      const ctx = createMockCtx();

      await expect(
        c.getAuthorizationUrl(ctx, { userId: "u1", provider: "google" }),
      ).rejects.toThrow(/rate limiter/);
      expect(ctx.runMutation).not.toHaveBeenCalled();
    });

    it("skips the gate entirely when rateLimit option is not configured", async () => {
      const ctx = createMockCtx();
      ctx.runMutation.mockResolvedValue("https://auth.google.com/...");

      await client.getAuthorizationUrl(ctx, { userId: "u1", provider: "google" });

      expect(ctx.runMutation).toHaveBeenCalled();
    });

    it("returns 429 from handleOAuthCallback when check returns false", async () => {
      const check = vi.fn().mockResolvedValue(false);
      const c = new OAuthClient(component, {
        siteUrl: "https://my-app.convex.site",
        providers,
        rateLimit: { check },
      });

      const ctx = createMockCtx();
      const request = new Request(
        "https://my-app.convex.site/oauth/callback?code=x&state=y",
      );
      const response = await c.handleOAuthCallback(ctx, request);

      expect(response.status).toBe(429);
      expect(check).toHaveBeenCalledWith(ctx, { operation: "callback" });
      expect(ctx.runAction).not.toHaveBeenCalled();
    });

    it("proceeds past handleOAuthCallback gate when check returns true", async () => {
      const check = vi.fn().mockResolvedValue(true);
      const c = new OAuthClient(component, {
        siteUrl: "https://my-app.convex.site",
        providers,
        rateLimit: { check },
      });

      const ctx = createMockCtx();
      ctx.runAction.mockResolvedValue({ success: true, provider: "google" });
      const request = new Request(
        "https://my-app.convex.site/oauth/callback?code=x&state=y",
      );
      const response = await c.handleOAuthCallback(ctx, request);

      expect(response.status).toBe(302);
      expect(ctx.runAction).toHaveBeenCalled();
    });
  });

  describe("HTTP route registration", () => {
    function createMockRouter() {
      return {
        route: vi.fn(),
      };
    }

    it("registerRoutes registers the default callback path with GET", () => {
      const router = createMockRouter();
      client.registerRoutes(router as never);
      expect(router.route).toHaveBeenCalledTimes(1);
      const call = router.route.mock.calls[0][0];
      expect(call.path).toBe("/oauth/callback");
      expect(call.method).toBe("GET");
      expect(typeof call.handler).toBe("function");
    });

    it("registerRoutes honors custom path and method", () => {
      const router = createMockRouter();
      client.registerRoutes(router as never, { path: "/custom/cb", method: "POST" });
      const call = router.route.mock.calls[0][0];
      expect(call.path).toBe("/custom/cb");
      expect(call.method).toBe("POST");
    });

    it("registerProviderRoute builds /oauth/{provider}/callback", () => {
      const router = createMockRouter();
      client.registerProviderRoute(router as never, "google");
      const call = router.route.mock.calls[0][0];
      expect(call.path).toBe("/oauth/google/callback");
      expect(call.method).toBe("GET");
    });

    it("registerProviderRoute honors method override", () => {
      const router = createMockRouter();
      client.registerProviderRoute(router as never, "github", { method: "POST" });
      const call = router.route.mock.calls[0][0];
      expect(call.method).toBe("POST");
    });

    it("registerAllProviderRoutes registers one route per provider", () => {
      const router = createMockRouter();
      client.registerAllProviderRoutes(router as never, ["google", "github", "slack"]);
      expect(router.route).toHaveBeenCalledTimes(3);
      const paths = router.route.mock.calls.map((c: unknown[]) => (c[0] as { path: string }).path);
      expect(paths).toEqual([
        "/oauth/google/callback",
        "/oauth/github/callback",
        "/oauth/slack/callback",
      ]);
    });

    it("registerAllProviderRoutes on empty list registers nothing", () => {
      const router = createMockRouter();
      client.registerAllProviderRoutes(router as never, []);
      expect(router.route).not.toHaveBeenCalled();
    });

    it("registerWebhookRoute registers default /oauth/webhook path with POST", () => {
      const router = createMockRouter();
      const handler = vi.fn();
      client.registerWebhookRoute(router as never, handler);
      const call = router.route.mock.calls[0][0];
      expect(call.path).toBe("/oauth/webhook");
      expect(call.method).toBe("POST");
      expect(typeof call.handler).toBe("function");
    });

    it("registerWebhookRoute honors custom path", () => {
      const router = createMockRouter();
      const handler = vi.fn();
      client.registerWebhookRoute(router as never, handler, { path: "/hooks/oauth" });
      const call = router.route.mock.calls[0][0];
      expect(call.path).toBe("/hooks/oauth");
    });
  });

  describe("getRedirectUri", () => {
    it("returns the single callbackPath when usePerProviderCallbacks is not set", () => {
      expect(client.getRedirectUri()).toBe("https://my-app.convex.site/oauth/callback");
      expect(client.getRedirectUri("google")).toBe("https://my-app.convex.site/oauth/callback");
    });

    it("returns provider-scoped path when usePerProviderCallbacks is true", () => {
      const perProvider = new OAuthClient(component, {
        siteUrl: "https://my-app.convex.site",
        usePerProviderCallbacks: true,
        providers,
      });
      expect(perProvider.getRedirectUri("google")).toBe(
        "https://my-app.convex.site/oauth/google/callback",
      );
      expect(perProvider.getRedirectUri("github")).toBe(
        "https://my-app.convex.site/oauth/github/callback",
      );
    });

    it("falls back to single callbackPath when provider omitted even with per-provider flag", () => {
      const perProvider = new OAuthClient(component, {
        siteUrl: "https://my-app.convex.site",
        usePerProviderCallbacks: true,
        providers,
      });
      expect(perProvider.getRedirectUri()).toBe("https://my-app.convex.site/oauth/callback");
    });
  });
});
