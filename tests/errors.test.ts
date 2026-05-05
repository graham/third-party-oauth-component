import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import {
  OAuthError,
  redactTokenLikeFields,
  sanitizeLoginHint,
} from "../src/component/errors.js";
import type { OAuthErrorCode } from "../src/component/errors.js";

describe("OAuthError", () => {
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("constructs with all fields", () => {
    const err = new OAuthError({
      code: "TOKEN_NOT_FOUND",
      message: "No token for user abc",
      provider: "google",
      step: "getValidToken",
      httpStatus: 404,
      responseBody: '{"error":"not found"}',
    });

    expect(err.name).toBe("OAuthError");
    expect(err.code).toBe("TOKEN_NOT_FOUND");
    expect(err.message).toBe("No token for user abc");
    expect(err.provider).toBe("google");
    expect(err.step).toBe("getValidToken");
    expect(err.httpStatus).toBe(404);
    expect(err.responseBody).toBe('{"error":"not found"}');
  });

  it("inherits from Error", () => {
    const err = new OAuthError({
      code: "PROVIDER_NOT_FOUND",
      message: "test",
    });
    expect(err).toBeInstanceOf(Error);
    expect(err.stack).toBeDefined();
  });

  it("logs to console.error on construction with full context", () => {
    new OAuthError({
      code: "TOKEN_EXCHANGE_FAILED",
      message: "Exchange failed",
      provider: "github",
      step: "callback",
      httpStatus: 400,
      responseBody: "bad request",
    });

    expect(errorSpy).toHaveBeenCalled();
    const logged = errorSpy.mock.calls[errorSpy.mock.calls.length - 1][0];
    expect(logged).toContain("[OAuth]");
    expect(logged).toContain("TOKEN_EXCHANGE_FAILED");
    expect(logged).toContain("[github]");
    expect(logged).toContain("(callback)");
    expect(logged).toContain("Exchange failed");
    expect(logged).toContain("HTTP 400");
    expect(logged).toContain("bad request");
  });

  it("logs without optional fields and does not include undefined markers", () => {
    new OAuthError({
      code: "STATE_INVALID",
      message: "Bad state",
    });

    const logged = errorSpy.mock.calls[errorSpy.mock.calls.length - 1][0];
    expect(logged).toContain("STATE_INVALID");
    expect(logged).toContain("Bad state");
    // Should not contain bracket/paren wrappers for missing fields
    expect(logged).not.toContain("[undefined]");
    expect(logged).not.toContain("(undefined)");
    expect(logged).not.toContain("HTTP undefined");
  });

  it("serializes to JSON", () => {
    const err = new OAuthError({
      code: "REVOKE_FAILED",
      message: "revoke error",
      provider: "google",
    });

    const json = err.toJSON();
    expect(json).toEqual({
      code: "REVOKE_FAILED",
      message: "revoke error",
      provider: "google",
      step: undefined,
      httpStatus: undefined,
      responseBody: undefined,
    });
  });

  it("truncates long response bodies in logs", () => {
    const longBody = "x".repeat(1000);
    new OAuthError({
      code: "TOKEN_EXCHANGE_FAILED",
      message: "fail",
      responseBody: longBody,
    });

    const logged = errorSpy.mock.calls[errorSpy.mock.calls.length - 1][0];
    // The logged string should be much shorter than the full body
    expect(logged.length).toBeLessThan(longBody.length);
    expect(logged).toContain("...");
  });

  it("covers all error codes as valid", () => {
    const codes: OAuthErrorCode[] = [
      "PROVIDER_NOT_FOUND",
      "STATE_INVALID",
      "CALLBACK_MISSING_PARAMS",
      "CALLBACK_PROVIDER_ERROR",
      "TOKEN_EXCHANGE_FAILED",
      "TOKEN_REFRESH_FAILED",
      "TOKEN_NOT_FOUND",
      "TOKEN_EXPIRED_NO_REFRESH",
      "REVOKE_FAILED",
      "TOKEN_REFRESH_IN_PROGRESS",
      "AMBIGUOUS_ACCOUNT",
      "INVALID_CONFIGURATION",
      "RATE_LIMITED",
    ];

    for (const code of codes) {
      const err = new OAuthError({ code, message: `test ${code}` });
      expect(err.code).toBe(code);
    }
  });
});

describe("redactTokenLikeFields", () => {
  it("redacts access_token in JSON", () => {
    const input = '{"access_token":"ya29.secret-value","expires_in":3600}';
    const out = redactTokenLikeFields(input);
    expect(out).not.toContain("ya29.secret-value");
    expect(out).toContain('"access_token":"[REDACTED]"');
    expect(out).toContain("expires_in");
  });

  it("redacts refresh_token and id_token in JSON", () => {
    const input =
      '{"refresh_token":"1//refreshy","id_token":"eyJhbGciOi.JWT.parts","scope":"email"}';
    const out = redactTokenLikeFields(input);
    expect(out).not.toContain("1//refreshy");
    expect(out).not.toContain("eyJhbGciOi.JWT.parts");
    expect(out).toContain('"refresh_token":"[REDACTED]"');
    expect(out).toContain('"id_token":"[REDACTED]"');
    expect(out).toContain('"scope":"email"');
  });

  it("redacts client_secret in JSON", () => {
    const input = '{"error":"invalid_client","client_secret":"top-secret"}';
    const out = redactTokenLikeFields(input);
    expect(out).not.toContain("top-secret");
    expect(out).toContain('"client_secret":"[REDACTED]"');
  });

  it("redacts form-encoded bodies", () => {
    const input = "access_token=ya29.abc&refresh_token=rf123&scope=email";
    const out = redactTokenLikeFields(input);
    expect(out).not.toContain("ya29.abc");
    expect(out).not.toContain("rf123");
    expect(out).toContain("access_token=[REDACTED]");
    expect(out).toContain("refresh_token=[REDACTED]");
    expect(out).toContain("scope=email");
  });

  it("leaves non-sensitive JSON unchanged", () => {
    const input = '{"error":"invalid_grant","error_description":"code used"}';
    expect(redactTokenLikeFields(input)).toBe(input);
  });

  it("is case-insensitive on the key", () => {
    const input = '{"Access_Token":"x","Refresh_Token":"y"}';
    const out = redactTokenLikeFields(input);
    expect(out).not.toContain('"x"');
    expect(out).not.toContain('"y"');
  });

  it("handles empty string", () => {
    expect(redactTokenLikeFields("")).toBe("");
  });

  it("redacts even when value contains escaped quotes", () => {
    const input = '{"access_token":"abc\\"def"}';
    const out = redactTokenLikeFields(input);
    expect(out).not.toContain("abc");
    expect(out).toContain('"access_token":"[REDACTED]"');
  });
});

describe("sanitizeLoginHint", () => {
  it("passes through a typical email address unchanged", () => {
    expect(sanitizeLoginHint("user@example.com")).toBe("user@example.com");
  });

  it("returns undefined for undefined input", () => {
    expect(sanitizeLoginHint(undefined)).toBeUndefined();
  });

  it("returns undefined for empty string", () => {
    expect(sanitizeLoginHint("")).toBeUndefined();
  });

  it("strips carriage return and newline (log injection)", () => {
    expect(sanitizeLoginHint("user@example.com\r\n[OAuth] fake log entry")).toBe(
      "user@example.com[OAuth] fake log entry",
    );
  });

  it("strips tab and NUL", () => {
    expect(sanitizeLoginHint("a\tb\x00c")).toBe("abc");
  });

  it("strips DEL character", () => {
    expect(sanitizeLoginHint("abc\x7f")).toBe("abc");
  });

  it("returns undefined when input is only control chars", () => {
    expect(sanitizeLoginHint("\r\n\t\x00")).toBeUndefined();
  });

  it("preserves unicode, plus-addressing, and punctuation", () => {
    expect(sanitizeLoginHint("üser+work@exämple.com")).toBe("üser+work@exämple.com");
  });

  it("caps at 256 characters", () => {
    const long = "a".repeat(1000);
    const out = sanitizeLoginHint(long);
    expect(out).toBeDefined();
    expect(out!.length).toBe(256);
  });

  it("preserves inputs exactly at the cap", () => {
    const exactly256 = "a".repeat(256);
    expect(sanitizeLoginHint(exactly256)).toBe(exactly256);
  });
});

describe("parseProviderConfig", () => {
  it("parses a valid JSON config", async () => {
    const { parseProviderConfig } = await import("../src/component/public.js");
    const config = {
      provider: "google",
      clientId: "id",
      clientSecret: "secret",
      authorizationEndpoint: "https://auth",
      tokenEndpoint: "https://token",
      defaultScopes: ["email"],
    };
    expect(parseProviderConfig(JSON.stringify(config), "google")).toEqual(config);
  });

  it("throws INVALID_CONFIGURATION when JSON is malformed", async () => {
    const { parseProviderConfig } = await import("../src/component/public.js");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(() => parseProviderConfig("{not valid json", "google")).toThrow(
        /invalid serialized config/,
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("throws with provider name included in the error message", async () => {
    const { parseProviderConfig } = await import("../src/component/public.js");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(() => parseProviderConfig("garbage", "github")).toThrow(/"github"/);
    } finally {
      errorSpy.mockRestore();
    }
  });

  it("throws with errorCode INVALID_CONFIGURATION on the thrown error", async () => {
    const { parseProviderConfig } = await import("../src/component/public.js");
    const { OAuthError } = await import("../src/component/errors.js");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      try {
        parseProviderConfig("oops", "slack");
        expect.fail("should have thrown");
      } catch (err) {
        expect(err).toBeInstanceOf(OAuthError);
        expect((err as InstanceType<typeof OAuthError>).code).toBe("INVALID_CONFIGURATION");
      }
    } finally {
      errorSpy.mockRestore();
    }
  });
});

