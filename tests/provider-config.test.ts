import { describe, it, expect, beforeEach, afterEach } from "vitest";

import {
  normalizeProviderConfig,
  normalizeProviderConfigs,
  isUnresolvedEnv,
  unresolvedEnvName,
  collectMissingEnvVars,
  type OAuthProviderConfig,
} from "../src/providerConfig";

function makeConfig(overrides: Partial<OAuthProviderConfig> = {}): OAuthProviderConfig {
  return {
    provider: "test",
    clientId: "static-id",
    clientSecret: "static-secret",
    authorizationEndpoint: "https://auth.example.com/authorize",
    tokenEndpoint: "https://auth.example.com/token",
    defaultScopes: ["read"],
    ...overrides,
  };
}

describe("env: resolution in normalizeProviderConfig", () => {
  const envVars: Record<string, string> = {};

  beforeEach(() => {
    Object.keys(envVars).forEach((key) => delete process.env[key]);
  });

  afterEach(() => {
    Object.keys(envVars).forEach((key) => delete process.env[key]);
  });

  function setEnv(key: string, value: string) {
    envVars[key] = value;
    process.env[key] = value;
  }

  it("resolves env: prefixed clientId and clientSecret", () => {
    setEnv("MY_CLIENT_ID", "resolved-id");
    setEnv("MY_CLIENT_SECRET", "resolved-secret");

    const result = normalizeProviderConfig(
      makeConfig({
        clientId: "env:MY_CLIENT_ID",
        clientSecret: "env:MY_CLIENT_SECRET",
      }),
    );

    expect(result.clientId).toBe("resolved-id");
    expect(result.clientSecret).toBe("resolved-secret");
  });

  it("passes through non-env: strings unchanged", () => {
    const result = normalizeProviderConfig(
      makeConfig({
        clientId: "literal-id",
        clientSecret: "literal-secret",
      }),
    );

    expect(result.clientId).toBe("literal-id");
    expect(result.clientSecret).toBe("literal-secret");
  });

  it("returns sentinel when referenced env var is not set", () => {
    const result = normalizeProviderConfig(makeConfig({ clientId: "env:MISSING_VAR" }));
    expect(result.clientId).toBe("__UNSET_ENV:MISSING_VAR__");
    expect(isUnresolvedEnv(result.clientId)).toBe(true);
    expect(unresolvedEnvName(result.clientId)).toBe("MISSING_VAR");
  });

  it("leaves optional fields as undefined when not provided", () => {
    const result = normalizeProviderConfig(
      makeConfig({
        refreshEndpoint: undefined,
        revokeEndpoint: undefined,
        userInfoEndpoint: undefined,
        extraAuthParams: undefined,
      }),
    );

    expect(result.refreshEndpoint).toBeUndefined();
    expect(result.revokeEndpoint).toBeUndefined();
    expect(result.userInfoEndpoint).toBeUndefined();
    expect(result.extraAuthParams).toBeUndefined();
  });

  it("resolves env: in optional endpoint fields", () => {
    setEnv("REFRESH_URL", "https://refresh.example.com");
    setEnv("REVOKE_URL", "https://revoke.example.com");
    setEnv("USERINFO_URL", "https://userinfo.example.com");

    const result = normalizeProviderConfig(
      makeConfig({
        refreshEndpoint: "env:REFRESH_URL",
        revokeEndpoint: "env:REVOKE_URL",
        userInfoEndpoint: "env:USERINFO_URL",
      }),
    );

    expect(result.refreshEndpoint).toBe("https://refresh.example.com");
    expect(result.revokeEndpoint).toBe("https://revoke.example.com");
    expect(result.userInfoEndpoint).toBe("https://userinfo.example.com");
  });

  it("resolves env: values in extraAuthParams", () => {
    setEnv("TENANT_ID", "my-tenant");

    const result = normalizeProviderConfig(
      makeConfig({
        extraAuthParams: {
          tenant: "env:TENANT_ID",
          static_param: "literal-value",
        },
      }),
    );

    expect(result.extraAuthParams).toEqual({
      tenant: "my-tenant",
      static_param: "literal-value",
    });
  });

  it("works through normalizeProviderConfigs", () => {
    setEnv("GOOGLE_ID", "g-id");
    setEnv("GOOGLE_SECRET", "g-secret");

    const result = normalizeProviderConfigs({
      Google: makeConfig({
        provider: "Google",
        clientId: "env:GOOGLE_ID",
        clientSecret: "env:GOOGLE_SECRET",
      }),
    });

    expect(result["google"].clientId).toBe("g-id");
    expect(result["google"].clientSecret).toBe("g-secret");
  });
});

describe("isUnresolvedEnv", () => {
  it("returns true for sentinel values", () => {
    expect(isUnresolvedEnv("__UNSET_ENV:FOO__")).toBe(true);
  });

  it("returns false for normal values", () => {
    expect(isUnresolvedEnv("some-client-id")).toBe(false);
    expect(isUnresolvedEnv("__UNSET_ENV:")).toBe(false);
    expect(isUnresolvedEnv("")).toBe(false);
  });
});

describe("unresolvedEnvName", () => {
  it("extracts the env var name from a sentinel", () => {
    expect(unresolvedEnvName("__UNSET_ENV:MY_VAR__")).toBe("MY_VAR");
  });

  it("returns null for non-sentinel values", () => {
    expect(unresolvedEnvName("normal-value")).toBeNull();
  });
});

describe("collectMissingEnvVars", () => {
  it("returns empty array when all values are resolved", () => {
    const config = makeConfig();
    const result = collectMissingEnvVars(config);
    expect(result).toEqual([]);
  });

  it("detects missing env vars in required fields", () => {
    const config = makeConfig({
      clientId: "__UNSET_ENV:CLIENT_ID__",
      clientSecret: "__UNSET_ENV:CLIENT_SECRET__",
    });
    const result = collectMissingEnvVars(config);
    expect(result).toEqual([
      { field: "clientId", envVar: "CLIENT_ID" },
      { field: "clientSecret", envVar: "CLIENT_SECRET" },
    ]);
  });

  it("detects missing env vars in optional fields", () => {
    const config = makeConfig({
      refreshEndpoint: "__UNSET_ENV:REFRESH_URL__",
    });
    const result = collectMissingEnvVars(config);
    expect(result).toEqual([{ field: "refreshEndpoint", envVar: "REFRESH_URL" }]);
  });

  it("detects missing env vars in extraAuthParams", () => {
    const config = makeConfig({
      extraAuthParams: {
        tenant: "__UNSET_ENV:TENANT_ID__",
        ok: "literal",
      },
    });
    const result = collectMissingEnvVars(config);
    expect(result).toEqual([{ field: "extraAuthParams.tenant", envVar: "TENANT_ID" }]);
  });

  it("works end-to-end with normalizeProviderConfig", () => {
    const config = normalizeProviderConfig(
      makeConfig({
        clientId: "env:TOTALLY_MISSING",
        clientSecret: "literal-secret",
      }),
    );
    const result = collectMissingEnvVars(config);
    expect(result).toEqual([{ field: "clientId", envVar: "TOTALLY_MISSING" }]);
  });
});
