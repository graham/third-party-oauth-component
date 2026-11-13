# Migration Guide

Change sets are documented in reverse chronological order. Each section lists
the changes in its release and whether they require consumer action.

## Convex 1.50 modernization

### Breaking: `adminApi()` requires an `authorize` hook

Every function returned by `adminApi()` is a public Convex endpoint. Previously
they ran without any auth check, so any client could call `refreshToken` to
read another user's access token, `getProvider` to read the client secret, or
`getAuthorizationUrl` to send an authorization code to an arbitrary
`redirectUri`.

- **Action required:** pass `authorize`. It runs before every admin function
  with the function's context and `{ operation }`; throw or return `false` to
  reject.

  ```ts
  oauthClient.adminApi({
    authorize: async (ctx) => (await getAuthUserId(ctx)) !== null,
  });
  ```

- `getProvider` now returns the client secret masked (`****abcd`).
- `getAuthorizationUrl` rejects a `redirectUri` that is not the app's OAuth
  callback URL (`getRedirectUri(provider)`).

### Typed component API

The component's `_generated/` directory is now committed and the client uses
the generated `ComponentApi` type instead of a hand-rolled mapping. The
previous mapping resolved to `any`, so result types are now checked.

- `ThirdPartyOAuthApi` is a deprecated alias of `ComponentApi`.
- `getValidToken` and `testProviderApi` return discriminated unions: after
  checking `result.success`, `accessToken`/`expiresAt` (or `data`) are
  non-optional on success and `error`/`errorCode` are non-optional on failure.
  Runtime values are unchanged.
- `getTokenInfo` returns `{ connected: true, ... } | { error: true, errorCode:
  "AMBIGUOUS_ACCOUNT", ... } | null`; narrow with `"error" in info` before
  reading connection fields.

### Requirements

- Node.js 22 or newer (required by `convex` 1.49+).
- `convex` peer dependency is now `^1.35.0`.

### Other changes (no action required)

- New indexes `oauthTokens.by_provider` and `oauthStates.by_provider`;
  `removeProvider` and `listAllConnections({ provider })` no longer scan the
  whole table.
- Expired-state cleanup reads only expired rows via the `by_expires` index
  range, in batches of 500, and runs from an internal mutation.
- New `third-party-oauth/test` export for registering the component with
  `convex-test`.
- New `useNow` and `formatExpiry` exports from `third-party-oauth/react`. The
  admin panel's expiry times now update while open.

## Security pass

Four security fixes, **none of which change the public API**. Safe to upgrade
without consumer code changes.

### `rawTokenResponse` no longer written by the callback handler

The `rawTokenResponse` column was a verbatim JSON copy of the provider's
token response, including the access token and refresh token. Nothing in
the component or any known consumer reads it, so the callback handler no
longer writes it.

- **Schema unchanged.** The column is still defined as `v.optional(v.string())`,
  so existing rows that have it populated continue to validate.
- **Public `storeTokens` mutation arg unchanged.** External callers that pass
  `rawTokenResponse` still work; the value is persisted if supplied.
- **Action required:** none. Optionally, run a one-shot script in your own
  app to null out the field on existing rows if you want defense in depth.

### `afterCallbackRedirectUrl` is validated at construction time

`new OAuthClient({ afterCallbackRedirectUrl })` now rejects values that are
not a relative path starting with `/` or an absolute `http`/`https` URL.
Protocol-relative (`//evil.com`), `javascript:`, `data:`, `file:`, etc. throw.

- **Action required:** none for any reasonable value. If you were passing an
  unusual URL, the error message tells you exactly what's wrong.

### Provider response bodies in errors are scrubbed

HTTP response bodies embedded in the `error` string returned from
`exchangeCodeForTokens` / `getValidToken` / token revocation, in the
persisted `lastRefreshError` field, and in server logs now have
`access_token`, `refresh_token`, `id_token`, `client_secret`, and
`assertion` values replaced with `[REDACTED]`.

- **Error shape unchanged.** `{ success, error, errorCode, provider }` is
  identical; only the body of the `error` string differs when the provider
  response happened to contain a token-like field.
- **Action required:** none, unless you were screen-scraping the `error`
  string for a token value (which would be a bug).

### `loginHint` is sanitized

`getAuthorizationUrl({ loginHint })` now strips ASCII control characters
(CR, LF, NUL, tab, ...) and caps the value at 256 characters before it's
used as the `login_hint` OAuth param, persisted to `oauthStates`, or logged.

- **Action required:** none. Typical email addresses pass through untouched.

### `revokeAndDisconnect` — return shape extended (additive)

`revokeAndDisconnect` / `revokeAndDeleteConnection` previously returned
`{ revoked: boolean, deleted: boolean }` and silently swallowed failures.
The return shape now optionally includes `error`, `errorCode`, and
`accountEmails`:

```ts
{
  revoked: boolean;
  deleted: boolean;
  error?: string;
  errorCode?: "AMBIGUOUS_ACCOUNT" | "REVOKE_FAILED";
  accountEmails?: string[]; // present on AMBIGUOUS_ACCOUNT
}
```

- **Action required:** none. Callers reading only `revoked`/`deleted`
  continue to work unchanged. To improve UX, check `errorCode` to
  distinguish ambiguous-account vs revocation-failure cases.
- **Behavior change:** if the caller omits `accountEmail` for a user with
  multiple connected accounts, the call now returns early with
  `errorCode: "AMBIGUOUS_ACCOUNT"` **without** contacting the provider.
  Previously, the first token record was revoked and the delete step
  silently failed. This closes a bug where the wrong account could be
  revoked at the provider.

### Optional rate-limit hook (additive)

New `rateLimit` option on `OAuthClient`. When provided, `check` is called
before `getAuthorizationUrl` and before the token exchange inside
`handleOAuthCallback`. Return `false` to reject; the client throws
`OAuthError` with `code: "RATE_LIMITED"` (or the HTTP route returns
`429`).

Also adds `RATE_LIMITED` to `OAuthErrorCode`.

```ts
new OAuthClient(components.thirdPartyOAuth, {
  siteUrl,
  providers,
  rateLimit: {
    check: async (ctx, { userId, provider, operation }) => {
      // return true to allow, false to reject
      return true;
    },
  },
});
```

The component does not bundle a counter store -- plug in
`@convex-dev/rate-limiter` or your own per-user/provider counter.

- **Action required:** none. Default is OFF.

### Dead error codes removed (breaking type change)

Three values have been removed from the exported `OAuthErrorCode` union
because no handler in the component ever emitted them:

- `PROVIDER_ALREADY_EXISTS`
- `STATE_EXPIRED`
- `USER_INFO_FAILED`

If your code has `case "STATE_EXPIRED":` or `if (err.code === "PROVIDER_ALREADY_EXISTS")`
branches, TypeScript will now flag them. Those branches were unreachable at
runtime already -- the component returns a `null` value from state lookup
when the state is expired (handled via `STATE_INVALID` on the caller side),
silently skips userinfo fetch on error, and treats provider configuration
as app-owned (so there is no "already exists" condition).

- **Action required:** remove any dead `case`/`if` branches that referenced
  these codes.

### `testProviderApi` arg validator tightened (additive)

The admin-panel `testProviderApi` action previously had a fully permissive
arg validator (`{} as any`). It now declares the expected arg shape
explicitly -- `userId`, `provider`, `test`, and an optional `testConfig`
object with typed fields. `extraHeaders` and `fieldValues` inside
`testConfig` are now `Record<string, string>` instead of `v.any()`.

- **Action required:** none if the admin panel bundled with the component
  is in use; it already passes args matching the tightened shape. If your
  code calls `testProviderApi` directly with non-string header/field
  values, convert them to strings first.

### Convex return validators tightened (additive at runtime)

Three public actions previously declared `errorCode: v.optional(v.string())`.
The validators now list the exact codes each handler emits:

- `exchangeCodeForTokens` → `STATE_INVALID`, `TOKEN_EXCHANGE_FAILED`
- `getValidToken` → `TOKEN_NOT_FOUND`, `AMBIGUOUS_ACCOUNT`,
  `TOKEN_EXPIRED_NO_REFRESH`, `PROVIDER_NOT_FOUND`,
  `TOKEN_REFRESH_IN_PROGRESS`, `TOKEN_REFRESH_FAILED`
- `revokeAndDeleteConnection` → `AMBIGUOUS_ACCOUNT`, `REVOKE_FAILED`

- **Action required:** none at runtime. The handlers already returned only
  these codes; Convex now enforces it at the boundary. TypeScript consumers
  narrowing on `result.errorCode` get the exhaustive literal union instead
  of `string | undefined`.

### React types tightened (additive)

`OAuthAdminApi` function references previously had `any` for all return
types. They now carry concrete types:

- `listProviders` → `ProviderInfo[]`
- `listAllConnections` → `ConnectionInfo[]`
- `getProviderStats` → `ProviderStats[]`
- `getTokenInfo` → `TokenInfo` (discriminated union incl. AMBIGUOUS_ACCOUNT)
- `checkProviderHealth` → `HealthCheckResult[]`
- `refreshToken` → `RefreshTokenResult` (success | failure)
- `testProviderApi` → `ApiTestResult` (success | failure)
- `revokeAndDeleteConnection` → `RevokeAndDeleteResult` (incl. AMBIGUOUS_ACCOUNT shape)

Args types remain loose (`Record<string, unknown>`) for Convex compatibility.

- **Action required:** none at runtime. TypeScript consumers may need to
  narrow union returns (for example, `if (result.success) { result.accessToken }`);
  casts like `as ConnectionInfo[]` remain correct but are now redundant for
  return values. If your code asserted `Promise<any>` on a ref, you may want
  to drop the assertion to pick up the tighter type.

### `listAllConnectionsPaginated` — new query (additive)

Added alongside the existing unbounded `listAllConnections` query. Use when
your deployment has enough tokens that a full scan is slow or hits Convex
row-limit errors. Shape is the standard Convex `PaginationResult`:

```ts
import { paginationOptsValidator } from "convex/server";

// client-side:
const { page, isDone, continueCursor } = await oauthClient.listAllConnectionsPaginated(ctx, {
  paginationOpts: { numItems: 50, cursor: null },
});
```

Also exposed as `adminApi().listAllConnectionsPaginated`. Does not support a
provider filter -- filter the returned page on the caller side.

- **Action required:** none. The existing `listAllConnections` remains
  unchanged.

### `updateWebhookInfo` — now throws AMBIGUOUS_ACCOUNT for multi-account users

Previously, if a user had multiple accounts connected to the same provider
and `accountEmail` was omitted, the webhook info was silently attached to
an arbitrary record. This was undefined behavior. The mutation now throws
`OAuthError` with `code: "AMBIGUOUS_ACCOUNT"` in that case.

- **Action required:** if you call `updateWebhookInfo` from multi-account
  code paths, pass `accountEmail`. Single-account users and callers that
  already pass `accountEmail` are unaffected.

---

# Migration Guide: Multi-Account OAuth Support

This document covers the breaking changes introduced when multi-account OAuth support was added to this library. Read it carefully before upgrading your application.

---

## What Changed and Why

Previously, the library stored exactly one OAuth token per `(userId, provider)` pair. This made it impossible for a single user in your app to connect more than one account from the same provider — e.g., connecting both a personal Gmail and a work Gmail.

The new version supports multiple accounts per provider per user. Tokens are now uniquely identified by `(userId, provider, accountEmail)`. All operations that previously targeted a single token by `(userId, provider)` now accept an optional `accountEmail` parameter to identify which account to act on.

**The OAuth callback is already unauthenticated** — it always was. This means an authorization URL generated for a user can be pasted into any browser window (including one that is not logged in to your app), and the token will still be correctly associated with the original user. This enables a "connect another account" flow where a URL is sent to a different browser or device.

---

## Who Is Affected

You are affected if your application calls **any** of the following:

- `oauthClient.disconnect(ctx, { userId, provider })`
- `oauthClient.revokeAndDisconnect(ctx, { userId, provider })`
- `oauthClient.getValidToken(ctx, { userId, provider })`
- `oauthClient.getTokenInfo(ctx, { userId, provider })`
- `oauthClient.updateWebhookInfo(ctx, { userId, provider, ... })`
- `oauthClient.listConnections(ctx, { userId })` — return type changed
- `oauthClient.getTokenByWebhookChannel(ctx, { webhookChannelId })` — return type changed
- Admin API equivalents of the above

Single-account users (users who only ever connect one account per provider) will continue to work **without any code changes** as long as those users never connect a second account for the same provider. The new `accountEmail` parameter is optional and its absence falls back to the previous single-account behavior.

However, you should update your code proactively because:

1. `listConnections` now returns additional fields and may return multiple entries per provider. Any code that iterates over the result and assumes at-most-one entry per provider will be incorrect once multi-account is used.
2. If a user does accidentally connect a second account (without your app explicitly preventing it), operations that omit `accountEmail` will throw `AMBIGUOUS_ACCOUNT`.

---

## Breaking Changes

### 1. `listConnections` — return type expanded

The return type now includes `accountId` and `expiresAt`, and may contain **multiple entries for the same provider** when a user has connected more than one account.

**Before:**

```ts
const connections = await oauthClient.listConnections(ctx, { userId });
// Array<{ provider: string, accountEmail?: string, scope: string }>
// At most one entry per provider

const googleConn = connections.find((c) => c.provider === "google");
```

**After:**

```ts
const connections = await oauthClient.listConnections(ctx, { userId });
// Array<{ provider: string, accountEmail?: string, accountId?: string, scope: string, expiresAt: number, connected: true }>
// May contain multiple entries for the same provider

// Get ALL Google connections
const googleConns = connections.filter((c) => c.provider === "google");

// Get a specific Google account
const workGoogle = connections.find(
  (c) => c.provider === "google" && c.accountEmail === "work@company.com",
);
```

---

### 2. `disconnect` — throws `AMBIGUOUS_ACCOUNT` for multi-account users

**Before:**

```ts
// Worked unconditionally
await oauthClient.disconnect(ctx, { userId, provider: "google" });
```

**After (single account — no change needed):**

```ts
// Still works the same when the user has only one Google account
await oauthClient.disconnect(ctx, { userId, provider: "google" });
```

**After (multi-account — must specify):**

```ts
// Throws AMBIGUOUS_ACCOUNT if multiple accounts exist and accountEmail is omitted
// Pass accountEmail to target the correct account
await oauthClient.disconnect(ctx, {
  userId,
  provider: "google",
  accountEmail: "personal@gmail.com",
});
```

---

### 3. `revokeAndDisconnect` — same as `disconnect`

**Before:**

```ts
await oauthClient.revokeAndDisconnect(ctx, { userId, provider: "google" });
```

**After (multi-account):**

```ts
await oauthClient.revokeAndDisconnect(ctx, {
  userId,
  provider: "google",
  accountEmail: "personal@gmail.com",
});
```

---

### 4. `getValidToken` — same pattern

**Before:**

```ts
const result = await oauthClient.getValidToken(ctx, { userId, provider: "google" });
```

**After (multi-account):**

```ts
const result = await oauthClient.getValidToken(ctx, {
  userId,
  provider: "google",
  accountEmail: "work@company.com",
});
```

---

### 5. `getTokenInfo` — same pattern

**Before:**

```ts
const info = await oauthClient.getTokenInfo(ctx, { userId, provider: "google" });
```

**After (multi-account):**

```ts
const info = await oauthClient.getTokenInfo(ctx, {
  userId,
  provider: "google",
  accountEmail: "work@company.com",
});
```

---

### 6. `updateWebhookInfo` — same pattern

**Before:**

```ts
await oauthClient.updateWebhookInfo(ctx, {
  userId,
  provider,
  webhookChannelId,
  webhookExpiration,
});
```

**After (multi-account):**

```ts
await oauthClient.updateWebhookInfo(ctx, {
  userId,
  provider,
  webhookChannelId,
  webhookExpiration,
  accountEmail: "work@company.com", // specify which account owns this webhook
});
```

---

### 7. `getTokenByWebhookChannel` — return type gains `accountEmail`

**Before:**

```ts
const result = await oauthClient.getTokenByWebhookChannel(ctx, { webhookChannelId });
// { userId: string, provider: string } | null
```

**After:**

```ts
const result = await oauthClient.getTokenByWebhookChannel(ctx, { webhookChannelId });
// { userId: string, provider: string, accountEmail?: string } | null

// Use accountEmail when routing subsequent API calls
if (result) {
  const token = await oauthClient.getValidToken(ctx, {
    userId: result.userId,
    provider: result.provider,
    accountEmail: result.accountEmail, // pass through so the correct account is used
  });
}
```

---

### 8. Admin API — `deleteConnection`, `revokeAndDeleteConnection`, `refreshToken`

All three now accept optional `accountEmail`. Same behavior as the OAuthClient methods above.

**Before:**

```ts
// In a Convex mutation/action using the adminApi
await ctx.runMutation(api.oauthAdmin.deleteConnection, { userId, provider });
```

**After:**

```ts
await ctx.runMutation(api.oauthAdmin.deleteConnection, {
  userId,
  provider,
  accountEmail: "work@company.com", // required when user has multiple accounts
});
```

---

## Step-by-Step Migration

**Step 1: Update the library version** in your package.json and run `npm install`.

**Step 2: Deploy the schema change first.** The new `by_user_provider_account` index on `oauthTokens` must be built by Convex before code that uses it is deployed. Push the schema-only change, wait for the Convex dashboard to show the index as built, then deploy the rest.

**Step 3: Update `listConnections` usage.** Find every place you call `listConnections` and update the code to handle multiple entries per provider. At minimum, add a comment acknowledging the change even if you don't yet support multi-account.

```ts
// Before: assumed one connection per provider
const googleConnected = connections.some((c) => c.provider === "google");

// After: still works the same for the "is connected?" check
const googleConnected = connections.some((c) => c.provider === "google");

// Before: used find() to get the single connection
const googleConn = connections.find((c) => c.provider === "google");

// After: use filter() and present all accounts in your UI
const googleConns = connections.filter((c) => c.provider === "google");
```

**Step 4: Update webhook handlers.** If you use `getTokenByWebhookChannel`, pass the returned `accountEmail` through to subsequent `getValidToken` and `updateWebhookInfo` calls.

**Step 5: No data migration required.** Existing tokens already have `accountEmail` values (populated during the original OAuth flow via the userinfo endpoint). The new index is built automatically from existing data. No backfill mutations are needed.

**Step 6: Optionally add multi-account connect flow.** See the "New Features" section below.

---

## New Features

### Connecting a second account for the same provider

Use `loginHint` to direct the authorization flow to a specific email address, and present the resulting URL to the user:

```ts
const url = await oauthClient.getAuthorizationUrl(ctx, {
  userId,
  provider: "google",
  loginHint: "work@company.com", // pre-selects this account in Google's UI
});
// Redirect the user to `url`
```

After the user authorizes, the token is stored under `(userId, "google", "work@company.com")` alongside any existing Google token for that user.

### Shareable authorization URLs (connect from a different browser)

Sometimes a user needs to authorize in a browser that is logged into a different Google account, not their current browser session. Generate a URL with an extended TTL and send it to them:

```ts
import { SHAREABLE_STATE_TTL_MS } from "third-party-oauth-data";

const url = await oauthClient.getAuthorizationUrl(ctx, {
  userId,
  provider: "google",
  loginHint: "work@company.com",
  stateTtlMs: SHAREABLE_STATE_TTL_MS, // 1 hour instead of 10 minutes
});

// Present this URL to the user (e.g. "Open this link in your work browser")
// The OAuth callback is unauthenticated, so any browser can complete the flow.
// The token will be associated with `userId` regardless of which browser is used.
```

**Security note:** Extending the TTL increases the window during which a stolen URL could be replayed. The state token is a 256-bit random value so brute-force is not a concern; the risk is only URL interception. Use extended TTLs only when the use case requires it.

The maximum TTL is 24 hours, enforced by the library regardless of what `stateTtlMs` value is passed.

### Disconnecting a specific account

```ts
// Disconnect only the work Gmail, not the personal one
await oauthClient.disconnect(ctx, {
  userId,
  provider: "google",
  accountEmail: "work@company.com",
});
```

---

## Database

**No data migration is required.** Existing `oauthTokens` records are unaffected. The new `by_user_provider_account` index is built automatically by Convex from existing data when the schema change is deployed.

Existing tokens already have `accountEmail` populated (from the userinfo endpoint call during the original OAuth flow). If a token was stored without `accountEmail` (e.g. the provider has no userinfo endpoint), it continues to work identically — all operations fall back to single-account behavior for null-email tokens.

---

## Error Codes

### `AMBIGUOUS_ACCOUNT` (new)

**When it occurs:** A `disconnect`, `revokeAndDisconnect`, `getValidToken`, or similar operation was called without `accountEmail`, but the user has multiple accounts connected for the specified provider.

**Error message format:**

```
Multiple accounts are connected for user "{userId}" with provider "{provider}".
Specify accountEmail to identify which account to delete.
```

**How to handle:**

```ts
import { OAuthError } from "third-party-oauth-data";

try {
  await oauthClient.disconnect(ctx, { userId, provider: "google" });
} catch (err) {
  if (err instanceof OAuthError && err.code === "AMBIGUOUS_ACCOUNT") {
    // Prompt the user to select which account to disconnect
    const connections = await oauthClient.listConnections(ctx, { userId });
    const googleAccounts = connections.filter((c) => c.provider === "google");
    // Present googleAccounts to the user for selection...
  }
  throw err;
}
```

### Existing error codes — unchanged

All previously existing error codes (`TOKEN_NOT_FOUND`, `TOKEN_REFRESH_FAILED`, `STATE_INVALID`, etc.) continue to work the same way. Three codes that were declared but never emitted (`PROVIDER_ALREADY_EXISTS`, `STATE_EXPIRED`, `USER_INFO_FAILED`) have been removed from `OAuthErrorCode` -- see the "Dead error codes removed" entry at the top of this document for details.
