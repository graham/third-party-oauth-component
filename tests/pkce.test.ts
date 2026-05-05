import { describe, expect, it } from "vitest";

import {
  generateCodeChallenge,
  generateCodeVerifier,
  generateStateToken,
} from "../src/component/pkce.js";

describe("generateStateToken", () => {
  it("returns a 64-character hex string (32 random bytes)", () => {
    const token = generateStateToken();
    expect(token).toMatch(/^[0-9a-f]{64}$/);
  });

  it("produces unique values across calls", () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 100; i++) tokens.add(generateStateToken());
    expect(tokens.size).toBe(100);
  });
});

describe("generateCodeVerifier", () => {
  it("returns a base64url string of 43 characters (32 bytes → no padding)", () => {
    const verifier = generateCodeVerifier();
    // RFC 7636 requires 43-128 chars from the unreserved character set.
    expect(verifier.length).toBe(43);
    expect(verifier).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("does not include base64 padding or non-URL-safe chars", () => {
    for (let i = 0; i < 50; i++) {
      const v = generateCodeVerifier();
      expect(v).not.toContain("=");
      expect(v).not.toContain("+");
      expect(v).not.toContain("/");
    }
  });

  it("produces unique values across calls", () => {
    const set = new Set<string>();
    for (let i = 0; i < 100; i++) set.add(generateCodeVerifier());
    expect(set.size).toBe(100);
  });
});

describe("generateCodeChallenge", () => {
  it("matches RFC 7636 test vector for S256 method", async () => {
    // From RFC 7636 Appendix B.
    const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    const expected = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
    expect(await generateCodeChallenge(verifier)).toBe(expected);
  });

  it("produces base64url output without padding", async () => {
    const verifier = generateCodeVerifier();
    const challenge = await generateCodeChallenge(verifier);
    expect(challenge).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(challenge).not.toContain("=");
  });

  it("is deterministic for a given verifier", async () => {
    const verifier = "some-verifier-value-with-hyphens_and_underscores";
    const a = await generateCodeChallenge(verifier);
    const b = await generateCodeChallenge(verifier);
    expect(a).toBe(b);
  });

  it("produces a different challenge for different verifiers", async () => {
    const a = await generateCodeChallenge("verifier-one");
    const b = await generateCodeChallenge("verifier-two");
    expect(a).not.toBe(b);
  });

  it("rejects a tampered verifier (challenge differs by one character)", async () => {
    const original = generateCodeVerifier();
    const tampered = original.slice(0, -1) + (original.endsWith("A") ? "B" : "A");
    const challengeOriginal = await generateCodeChallenge(original);
    const challengeTampered = await generateCodeChallenge(tampered);
    expect(challengeOriginal).not.toBe(challengeTampered);
  });
});
