// @vitest-environment edge-runtime
import { defineTestApp } from "convex-test";
import { defineSchema } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OAuthProviderConfig } from "../src/providerConfig.js";
import { register } from "../src/test.js";

/**
 * Integration tests that run the real component functions against the
 * convex-test in-memory backend (schema validation, indexes, transactions).
 */

const google: OAuthProviderConfig = {
  provider: "google",
  clientId: "google-client-id",
  clientSecret: "google-client-secret",
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
  defaultScopes: ["openid", "email"],
  usePKCE: true,
};

const REDIRECT_URI = "https://example.convex.site/oauth/callback";

const app = defineTestApp({
  schema: defineSchema({}),
  components: { thirdPartyOAuth: { register } },
});
const { createTest } = app.defineModules({});

function setup() {
  return { t: createTest(), component: app.components.thirdPartyOAuth };
}

function stateFrom(url: string): string {
  const state = new URL(url).searchParams.get("state");
  if (!state) throw new Error("authorization URL has no state param");
  return state;
}

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("authorization state", () => {
  it("builds a PKCE authorization URL and consumes its state exactly once", async () => {
    const { t, component } = setup();
    const url = await t.mutation(component.public.getAuthorizationUrl, {
      userId: "user-1",
      provider: "google",
      providerConfig: JSON.stringify(google),
      redirectUri: REDIRECT_URI,
    });

    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe(google.authorizationEndpoint);
    expect(parsed.searchParams.get("client_id")).toBe(google.clientId);
    expect(parsed.searchParams.get("redirect_uri")).toBe(REDIRECT_URI);
    expect(parsed.searchParams.get("code_challenge_method")).toBe("S256");
    expect(parsed.searchParams.get("code_challenge")).toBeTruthy();

    const state = stateFrom(url);
    const first = await t.mutation(component.public.validateAndConsumeState, { state });
    expect(first).toMatchObject({ userId: "user-1", provider: "google" });
    expect(first?.codeVerifier).toBeTruthy();

    const second = await t.mutation(component.public.validateAndConsumeState, { state });
    expect(second).toBeNull();
  });

  it("cleanupExpiredStates removes only expired states", async () => {
    vi.useFakeTimers();
    const { t, component } = setup();
    const base = {
      userId: "user-1",
      provider: "google",
      providerConfig: JSON.stringify(google),
      redirectUri: REDIRECT_URI,
    };
    const shortLived = await t.mutation(component.public.getAuthorizationUrl, {
      ...base,
      stateTtlMs: 1_000,
    });
    const longLived = await t.mutation(component.public.getAuthorizationUrl, {
      ...base,
      stateTtlMs: 60 * 60 * 1000,
    });

    vi.advanceTimersByTime(5_000);
    expect(await t.mutation(component.public.cleanupExpiredStates, {})).toBe(1);

    expect(
      await t.mutation(component.public.validateAndConsumeState, { state: stateFrom(shortLived) }),
    ).toBeNull();
    expect(
      await t.mutation(component.public.validateAndConsumeState, { state: stateFrom(longLived) }),
    ).not.toBeNull();
  });
});

describe("token storage", () => {
  const token = {
    userId: "user-1",
    provider: "google",
    accessToken: "access-1",
    refreshToken: "refresh-1",
    tokenType: "Bearer",
    scope: "openid email",
    accountEmail: "a@example.com",
  };

  it("stores, lists, and deletes a connection", async () => {
    const { t, component } = setup();
    await t.mutation(component.public.storeTokens, {
      ...token,
      expiresAt: Date.now() + 3600_000,
    });

    const connections = await t.query(component.public.listConnections, { userId: "user-1" });
    expect(connections).toHaveLength(1);
    expect(connections[0]).toMatchObject({ provider: "google", accountEmail: "a@example.com" });

    const info = await t.query(component.public.getTokenInfo, {
      userId: "user-1",
      provider: "google",
    });
    expect(info).toMatchObject({ connected: true, scope: "openid email" });

    await t.mutation(component.public.deleteConnection, { userId: "user-1", provider: "google" });
    expect(await t.query(component.public.listConnections, { userId: "user-1" })).toEqual([]);
  });

  it("reports ambiguity when multiple accounts exist and no accountEmail is given", async () => {
    const { t, component } = setup();
    const expiresAt = Date.now() + 3600_000;
    await t.mutation(component.public.storeTokens, { ...token, expiresAt });
    await t.mutation(component.public.storeTokens, {
      ...token,
      accessToken: "access-2",
      accountEmail: "b@example.com",
      expiresAt,
    });

    const info = await t.query(component.public.getTokenInfo, {
      userId: "user-1",
      provider: "google",
    });
    expect(info).toMatchObject({ error: true, errorCode: "AMBIGUOUS_ACCOUNT" });

    const scoped = await t.action(component.public.getValidToken, {
      userId: "user-1",
      provider: "google",
      accountEmail: "b@example.com",
    });
    expect(scoped).toMatchObject({ success: true, accessToken: "access-2" });
  });

  it("removeProvider deletes tokens and pending states for that provider only", async () => {
    const { t, component } = setup();
    const expiresAt = Date.now() + 3600_000;
    await t.mutation(component.public.storeTokens, { ...token, expiresAt });
    await t.mutation(component.public.storeTokens, {
      ...token,
      provider: "github",
      accountEmail: undefined,
      expiresAt,
    });
    const pending = await t.mutation(component.public.getAuthorizationUrl, {
      userId: "user-1",
      provider: "google",
      providerConfig: JSON.stringify(google),
      redirectUri: REDIRECT_URI,
    });

    await t.mutation(component.public.removeProvider, { provider: "google" });

    const remaining = await t.query(component.public.listAllConnections, {});
    expect(remaining.map((c) => c.provider)).toEqual(["github"]);
    expect(
      await t.mutation(component.public.validateAndConsumeState, { state: stateFrom(pending) }),
    ).toBeNull();
  });
});

describe("token exchange and refresh", () => {
  it("exchanges an authorization code and stores the resulting tokens", async () => {
    const { t, component } = setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      expect(String(input)).toBe(google.tokenEndpoint);
      const body = new URLSearchParams(String(init?.body));
      expect(body.get("code")).toBe("auth-code");
      expect(body.get("code_verifier")).toBeTruthy();
      return Response.json({
        access_token: "fresh-access",
        refresh_token: "fresh-refresh",
        token_type: "Bearer",
        expires_in: 3600,
        scope: "openid email",
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const url = await t.mutation(component.public.getAuthorizationUrl, {
      userId: "user-1",
      provider: "google",
      providerConfig: JSON.stringify(google),
      redirectUri: REDIRECT_URI,
    });
    const result = await t.action(component.public.exchangeCodeForTokens, {
      code: "auth-code",
      state: stateFrom(url),
    });

    expect(result).toMatchObject({ success: true, provider: "google" });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const valid = await t.action(component.public.getValidToken, {
      userId: "user-1",
      provider: "google",
    });
    expect(valid).toMatchObject({ success: true, accessToken: "fresh-access" });
  });

  it("refreshes an expired token using the refresh token", async () => {
    const { t, component } = setup();
    await t.mutation(component.public.storeTokens, {
      userId: "user-1",
      provider: "google",
      accessToken: "stale-access",
      refreshToken: "refresh-1",
      tokenType: "Bearer",
      scope: "openid email",
      expiresAt: Date.now() - 1_000,
    });
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = new URLSearchParams(String(init?.body));
      expect(body.get("grant_type")).toBe("refresh_token");
      expect(body.get("refresh_token")).toBe("refresh-1");
      return Response.json({ access_token: "renewed-access", expires_in: 3600 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await t.action(component.public.getValidToken, {
      userId: "user-1",
      provider: "google",
      providerConfig: JSON.stringify(google),
    });

    expect(result).toMatchObject({ success: true, accessToken: "renewed-access" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
