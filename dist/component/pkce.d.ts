/**
 * PKCE (RFC 7636) and CSRF state helpers.
 *
 * These are pure functions factored out of the OAuth flow so they can be
 * unit-tested directly. They are consumed internally by the authorization URL
 * generator; nothing here is exposed to component consumers.
 */
export declare function generateStateToken(): string;
export declare function generateCodeVerifier(): string;
export declare function generateCodeChallenge(verifier: string): Promise<string>;
//# sourceMappingURL=pkce.d.ts.map