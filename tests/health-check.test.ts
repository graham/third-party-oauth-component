import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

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
      updateWebhookInfo: Symbol("updateWebhookInfo"),
      getTokenByWebhookChannel: Symbol("getTokenByWebhookChannel"),
      cleanupExpiredStates: Symbol("cleanupExpiredStates"),
      checkProviderHealth: Symbol("checkProviderHealth"),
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

describe("checkProviderHealth", () => {
  let client: OAuthClient;
  let component: ReturnType<typeof createMockComponent>;
  let providers: OAuthProviderConfigs;

  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});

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
        defaultScopes: ["calendar.readonly", "gmail.readonly"],
      },
      github: {
        provider: "github",
        clientId: "github-client-id",
        clientSecret: "github-client-secret",
        authorizationEndpoint: "https://github.com/login/oauth/authorize",
        tokenEndpoint: "https://github.com/login/oauth/access_token",
        refreshEndpoint: "https://github.com/login/oauth/access_token",
        defaultScopes: [],
      },
    };
    client = new OAuthClient(component, {
      siteUrl: "https://test.convex.site",
      providers,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("delegates to checkProviderHealth action with specific provider", async () => {
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue([
      {
        provider: "google",
        status: "ok",
        checks: [{ name: "config_exists", status: "pass", message: "Found" }],
      },
    ]);

    const result = await client.checkProviderHealth(ctx, {
      provider: "google",
    });

    expect(ctx.runAction).toHaveBeenCalledWith(component.public.checkProviderHealth, {
      provider: "google",
      providerConfigs: JSON.stringify(providers),
    });
    expect(result).toHaveLength(1);
    expect(result[0].provider).toBe("google");
    expect(result[0].status).toBe("ok");
  });

  it("delegates to checkProviderHealth action for all providers", async () => {
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue([
      { provider: "google", status: "ok", checks: [] },
      { provider: "github", status: "warning", checks: [] },
    ]);

    const result = await client.checkProviderHealth(ctx);

    expect(ctx.runAction).toHaveBeenCalledWith(component.public.checkProviderHealth, {
      provider: undefined,
      providerConfigs: JSON.stringify(providers),
    });
    expect(result).toHaveLength(2);
  });

  it("returns error status for unregistered provider", async () => {
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue([
      {
        provider: "nonexistent",
        status: "error",
        checks: [
          {
            name: "config_exists",
            status: "fail",
            message: 'Provider "nonexistent" is not registered.',
          },
        ],
      },
    ]);

    const result = await client.checkProviderHealth(ctx, {
      provider: "nonexistent",
    });

    expect(result[0].status).toBe("error");
    expect(result[0].checks[0].status).toBe("fail");
    expect(result[0].checks[0].name).toBe("config_exists");
  });

  it("returns all check details for a healthy provider", async () => {
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue([
      {
        provider: "google",
        status: "ok",
        checks: [
          {
            name: "config_exists",
            status: "pass",
            message: "Provider configuration found",
          },
          {
            name: "credentials_present",
            status: "pass",
            message: "clientId: abc12345..., clientSecret: ******** (present)",
          },
          {
            name: "endpoints_valid",
            status: "pass",
            message: "All 4 endpoint URLs are valid",
          },
          {
            name: "scopes_configured",
            status: "pass",
            message: "2 default scopes: calendar.readonly, gmail.readonly",
          },
          {
            name: "authorization_reachable",
            status: "pass",
            message: "authorization endpoint reachable (HTTP 200)",
          },
          {
            name: "token_reachable",
            status: "pass",
            message: "token endpoint reachable (HTTP 400)",
          },
        ],
      },
    ]);

    const result = await client.checkProviderHealth(ctx, {
      provider: "google",
    });

    expect(result[0].status).toBe("ok");
    expect(result[0].checks).toHaveLength(6);
    expect(result[0].checks.every((c) => c.status === "pass")).toBe(true);
  });

  it("returns warning when scopes are missing", async () => {
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue([
      {
        provider: "github",
        status: "warning",
        checks: [
          {
            name: "config_exists",
            status: "pass",
            message: "Provider configuration found",
          },
          {
            name: "scopes_configured",
            status: "warn",
            message: "No default scopes configured.",
          },
        ],
      },
    ]);

    const result = await client.checkProviderHealth(ctx, {
      provider: "github",
    });

    expect(result[0].status).toBe("warning");
    const scopeCheck = result[0].checks.find((c) => c.name === "scopes_configured");
    expect(scopeCheck?.status).toBe("warn");
  });

  it("returns error when endpoint is unreachable", async () => {
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue([
      {
        provider: "broken",
        status: "error",
        checks: [
          {
            name: "config_exists",
            status: "pass",
            message: "Provider configuration found",
          },
          {
            name: "token_reachable",
            status: "fail",
            message: "token endpoint unreachable: fetch failed",
          },
        ],
      },
    ]);

    const result = await client.checkProviderHealth(ctx, {
      provider: "broken",
    });

    expect(result[0].status).toBe("error");
    const tokenCheck = result[0].checks.find((c) => c.name === "token_reachable");
    expect(tokenCheck?.status).toBe("fail");
  });

  it("returns empty array when no providers registered", async () => {
    const ctx = createMockCtx();
    ctx.runAction.mockResolvedValue([]);

    const result = await client.checkProviderHealth(ctx);

    expect(result).toEqual([]);
  });
});
