# third-party-oauth

Third-party OAuth2 component for [Convex](https://convex.dev). It manages the
full authorization-code flow end to end: provider configuration, authorization
URL generation, CSRF state, PKCE, callback handling, token storage, automatic
refresh with single-flight locking, multi-account support per provider, webhook
channel routing, and a drop-in React admin panel.

The component is designed so the consuming app keeps OAuth credentials in its
own environment (no secrets stored in mutations or the DB beyond the access
and refresh tokens themselves), and so single-account integrations work with
zero ceremony while multi-account integrations remain explicit and safe.

## Contents

- [Features](#features)
- [Package exports](#package-exports)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Required setup (4 files)](#required-setup-4-files)
- [Environment variables](#environment-variables)
- [Provider setup walkthroughs](#provider-setup-walkthroughs)
- [Callback routing (decision point)](#callback-routing-decision-point)
- [Redirect URI](#redirect-uri-what-to-register-at-the-providers-developer-console)
- [Registering providers](#registering-providers)
- [Built-in provider presets](#built-in-provider-presets)
- [Using the OAuth flow](#using-the-oauth-flow-application-code)
- [Multi-account support](#multi-account-support)
- [Webhook integration](#webhook-integration-provider-push-notifications)
- [Disconnecting](#disconnecting)
- [Admin panel (React)](#admin-panel-react)
- [App-owned config file (optional pattern)](#app-owned-config-file-optional-pattern)
- [Error handling](#error-handling)
- [Rate limiting](#rate-limiting)
- [Database schema](#database-schema)
- [OAuthClient full API reference](#oauthclient-full-api-reference)
- [Verification checklist](#verification-checklist)
- [Common mistakes](#common-mistakes)
- [Troubleshooting](#troubleshooting)
- [Security considerations](#security-considerations)
- [Local development and testing](#local-development-and-testing)
- [Example app](#example-app)
- [License](#license)

---

## Features

- Full OAuth2 authorization-code flow with optional PKCE (RFC 7636 S256).
- CSRF-resistant state token (256-bit), one-shot consumption, configurable TTL
  (default 10 minutes, max 24 hours), automatic cleanup of abandoned states via
  a built-in cron.
- Automatic access-token refresh with single-flight locking so concurrent
  callers do not stampede the refresh endpoint.
- Multi-account per provider: a single user can connect both
  `personal@gmail.com` and `work@company.com`.
- Shareable authorization URLs (longer state TTL) for "open this in a different
  browser" flows.
- Webhook channel routing for provider push notifications (Gmail watch,
  Calendar push, Slack events, etc.).
- React admin panel with provider list, connection list, health checks, and
  per-provider API test buttons.
- Pluggable rate-limit hook (BYO counter, e.g.
  [`@convex-dev/rate-limiter`](https://www.npmjs.com/package/@convex-dev/rate-limiter)).
- Secrets and tokens are scrubbed from error messages and the persisted
  `lastRefreshError` field.

## Package exports

| Import path                       | What it gives you                                              |
| --------------------------------- | -------------------------------------------------------------- |
| `third-party-oauth`               | `OAuthClient` class, error types, `SHAREABLE_STATE_TTL_MS`     |
| `third-party-oauth/react`         | `OAuthAdminPanel` component, `PROVIDER_PRESETS`, types         |
| `third-party-oauth/convex.config` | Convex component definition (use in `convex/convex.config.ts`) |
| `third-party-oauth/test`          | `register(t)` helper for `convex-test` integration tests       |

---

## Installation

```bash
npm install third-party-oauth
# or
pnpm add third-party-oauth
# or
yarn add third-party-oauth
```

Peer dependencies (must already be installed in your app):

- Node.js `>=22`
- `convex` `^1.35.0`
- `react` and `react-dom` `^18 || ^19` (only required if you use
  `third-party-oauth/react`; declared optional)

---

## Quick start

The shortest path from zero to a working Google integration:

1. `npm install third-party-oauth`.
2. Create the four files described in [Required setup](#required-setup-4-files).
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` on your Convex deployment
   (`npx convex env set GOOGLE_CLIENT_ID ...`).
4. In the Google Cloud Console, register the redirect URI
   `https://<your-deployment>.convex.site/oauth/callback`.
5. From the frontend, call your wrapper mutation that invokes
   `oauthClient.getAuthorizationUrl(...)` and redirect the browser there.
6. After Google redirects back, call your wrapper action that invokes
   `oauthClient.getValidToken(...)` and use the returned `accessToken`.

If anything 404s on callback, you forgot step 2 file 3 (`convex/http.ts`) — see
the [Common mistakes](#common-mistakes) list.

---

## Required setup (4 files)

You must create or modify exactly four files to integrate this component.
Each file is shown in full below.

### File 1: `convex/convex.config.ts`

Register the component with your Convex app. If this file already exists, add
the `app.use` line.

```ts
import { defineApp } from "convex/server";
import thirdPartyOAuth from "third-party-oauth/convex.config";

const app = defineApp();
app.use(thirdPartyOAuth);
export default app;
```

### File 2: `convex/oauthSetup.ts`

Create the `OAuthClient` instance. This file is imported by other Convex files.

```ts
import { OAuthClient } from "third-party-oauth";

import { components } from "./_generated/api";

export const oauthClient = new OAuthClient(components.thirdPartyOAuth, {
  // REQUIRED. Convex HTTP-actions URL. Format: https://<deployment>.convex.site
  siteUrl: process.env.CONVEX_SITE_URL!,

  // OPTIONAL. Where to send the user after a successful callback. The literal
  // string "{provider}" is substituted at runtime. Defaults to siteUrl.
  afterCallbackRedirectUrl: "/",

  // OPTIONAL. Single shared callback (default) vs per-provider callback paths.
  // See "Callback routing" below.
  usePerProviderCallbacks: false,

  // REQUIRED for any provider you intend to use.
  providers: {
    google: {
      provider: "google",
      clientId: "env:GOOGLE_CLIENT_ID",
      clientSecret: "env:GOOGLE_CLIENT_SECRET",
      authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenEndpoint: "https://oauth2.googleapis.com/token",
      revokeEndpoint: "https://oauth2.googleapis.com/revoke",
      userInfoEndpoint: "https://openidconnect.googleapis.com/v1/userinfo",
      defaultScopes: ["openid", "email", "profile"],
      usePKCE: true,
      extraAuthParams: { access_type: "offline", prompt: "consent" },
    },
  },
});
```

### File 3: `convex/http.ts`

**This is the most critical file.** Without registering the OAuth callback
route, the provider redirects the user to a URL that returns 404 and the flow
fails silently.

If this file already exists (e.g. for Convex Auth), add the OAuth registration
alongside the existing routes — do **not** overwrite it.

```ts
import { httpRouter } from "convex/server";

import { oauthClient } from "./oauthSetup";

const http = httpRouter();

// Creates GET /oauth/callback
oauthClient.registerRoutes(http);

export default http;
```

If you set `usePerProviderCallbacks: true` in `oauthSetup.ts`, use this instead:

```ts
import { httpRouter } from "convex/server";

import { oauthClient } from "./oauthSetup";

const http = httpRouter();

// One callback route per provider, e.g. GET /oauth/google/callback.
oauthClient.registerProviderRoute(http, "google");
oauthClient.registerProviderRoute(http, "github");
// Or in one call:
// oauthClient.registerAllProviderRoutes(http, ["google", "github", "slack"]);

export default http;
```

### File 4: `convex/oauthAdmin.ts`

Re-export the admin API. The React admin panel calls these; they are also
useful for programmatic admin tasks.

These are public Convex endpoints that can read access tokens, mint
authorization URLs for any user, and delete connections, so `adminApi()`
requires an `authorize` hook. It runs before every admin function; throw or
return `false` to reject the call.

```ts
import { getAuthUserId } from "@convex-dev/auth/server";

import { oauthClient } from "./oauthSetup";

export const {
  listProviders,
  getProvider,
  listAllConnections,
  listAllConnectionsPaginated,
  getProviderStats,
  getTokenInfo,
  getAuthorizationUrl,
  deleteConnection,
  revokeAndDeleteConnection,
  removeProvider,
  cleanupExpiredStates,
  checkProviderHealth,
  refreshToken,
  testProviderApi,
  // Backwards-compat: present but always throws "config-managed" if called.
  // Required only if you use a pre-config-managed admin panel build.
  registerProvider,
} = oauthClient.adminApi({
  authorize: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId === null) return false;
    // Check your own admin role here, e.g. via ctx.runQuery(internal.users.isAdmin, ...).
    return true;
  },
});
```

If you do not use the React admin panel, you can pick a smaller subset — only
export the functions you actually invoke from the client.

> Provider definitions live in app code (see [Registering providers](#registering-providers))
> and are not stored in the database. There is no runtime "add provider"
> mutation. `adminApi().registerProvider` exists for backwards compatibility
> with older admin-panel builds and throws
> `"Provider <name> is config-managed"` if invoked. `removeProvider` does still
> work — it deletes all tokens and pending states for a given provider
> (useful for "disconnect everyone from Google").

---

## Environment variables

The component itself reads only what is referenced via `env:` in your provider
configs, plus the standard Convex `CONVEX_SITE_URL`.

| Variable                        | Where it is read                                    | Notes                                        |
| ------------------------------- | --------------------------------------------------- | -------------------------------------------- |
| `CONVEX_SITE_URL`               | `siteUrl` option (recommended pattern)              | Set automatically by Convex in production.   |
| Any value of the form `env:FOO` | `clientId`, `clientSecret`, etc. in provider config | Resolved when the provider is actually used. |

Set provider secrets per-deployment:

```bash
npx convex env set GOOGLE_CLIENT_ID "..."
npx convex env set GOOGLE_CLIENT_SECRET "..."
```

Missing env vars do **not** fail at construction time; they fail with a clear
error the first time the provider is used. The admin panel's "Health" tab and
the `checkProviderHealth` action surface them up front.

---

## Provider setup walkthroughs

Both walkthroughs assume `usePerProviderCallbacks: false` (the default). For
per-provider callbacks, replace `/oauth/callback` with `/oauth/<name>/callback`.

### Google

1. Open the [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
   → APIs & Services → Credentials → Create Credentials → OAuth client ID.
2. Application type: Web application.
3. **Authorized redirect URIs:** add `https://<deployment>.convex.site/oauth/callback`.
4. Copy the client ID and client secret.
5. Set them on Convex:
   ```bash
   npx convex env set GOOGLE_CLIENT_ID "..."
   npx convex env set GOOGLE_CLIENT_SECRET "..."
   ```
6. Add the provider to `oauthSetup.ts`:
   ```ts
   google: {
     provider: "google",
     clientId: "env:GOOGLE_CLIENT_ID",
     clientSecret: "env:GOOGLE_CLIENT_SECRET",
     authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
     tokenEndpoint: "https://oauth2.googleapis.com/token",
     revokeEndpoint: "https://oauth2.googleapis.com/revoke",
     userInfoEndpoint: "https://openidconnect.googleapis.com/v1/userinfo",
     defaultScopes: ["openid", "email", "profile"],
     usePKCE: true,
     // Required to receive a refresh token from Google:
     extraAuthParams: { access_type: "offline", prompt: "consent" },
   }
   ```

Notes:

- Google only returns a refresh token when both `access_type=offline` and
  `prompt=consent` are present. Without the latter, repeat authorizations of
  the same scopes return only an access token.
- For service-specific scopes (Calendar, Gmail, Drive), append the relevant
  scope URLs to `defaultScopes` and enable the corresponding API in the GCP
  project.

### GitHub

1. Open [GitHub → Settings → Developer settings → OAuth Apps → New OAuth App](https://github.com/settings/developers).
2. **Authorization callback URL:** `https://<deployment>.convex.site/oauth/callback`.
3. Copy the client ID and generate a client secret.
4. Set them on Convex:
   ```bash
   npx convex env set GITHUB_CLIENT_ID "..."
   npx convex env set GITHUB_CLIENT_SECRET "..."
   ```
5. Add the provider:
   ```ts
   github: {
     provider: "github",
     clientId: "env:GITHUB_CLIENT_ID",
     clientSecret: "env:GITHUB_CLIENT_SECRET",
     authorizationEndpoint: "https://github.com/login/oauth/authorize",
     tokenEndpoint: "https://github.com/login/oauth/access_token",
     userInfoEndpoint: "https://api.github.com/user",
     defaultScopes: ["read:user", "user:email"],
     usePKCE: false,
   }
   ```

Notes:

- Standard GitHub OAuth tokens do **not** expire and have no refresh token.
  `getValidToken` will return the stored token unchanged. To revoke, send the
  user to the application's authorized-applications page.
- For GitHub Apps (different product), refresh tokens are supported; consult
  GitHub's docs for the correct endpoints.

For other providers, [`PROVIDER_PRESETS`](#built-in-provider-presets) ships
ready-made endpoint sets you can copy.

---

## Callback routing (decision point)

There are two callback modes. Pick one.

**Mode A: shared callback (default, recommended for most apps)**

- `OAuthClient` option: `usePerProviderCallbacks: false` (or omit it).
- HTTP route: `oauthClient.registerRoutes(http)`.
- Callback path: `/oauth/callback`.
- Redirect URI registered at the provider:
  `{CONVEX_SITE_URL}/oauth/callback`.
- All providers share one callback URL.

**Mode B: per-provider callbacks**

- `OAuthClient` option: `usePerProviderCallbacks: true`.
- HTTP routes: `oauthClient.registerProviderRoute(http, "google")` for each
  provider (or `registerAllProviderRoutes`).
- Callback path: `/oauth/{provider}/callback`.
- Redirect URI registered at the provider:
  `{CONVEX_SITE_URL}/oauth/google/callback`.
- Use this when a provider requires an exact redirect URI match per integration
  or when the integration runs multiple OAuth apps for the same provider.

**Critical rule:** the `usePerProviderCallbacks` setting and the route
registration in `convex/http.ts` must agree. If you set
`usePerProviderCallbacks: true` but only call `registerRoutes(http)`, the
provider redirects to `/oauth/google/callback` which has no handler — 404. If
you register per-provider routes but leave `usePerProviderCallbacks: false`,
the authorization URL points to `/oauth/callback` which won't match.

---

## Redirect URI (what to register at the provider's developer console)

When creating an OAuth app at a provider (Google Cloud Console, GitHub
Developer Settings, etc.), the provider asks for an "authorized redirect URI."
This must exactly match what the component sends.

```
# usePerProviderCallbacks: false (default)
{CONVEX_SITE_URL}/oauth/callback

# usePerProviderCallbacks: true
{CONVEX_SITE_URL}/oauth/google/callback     # for google
{CONVEX_SITE_URL}/oauth/github/callback     # for github
{CONVEX_SITE_URL}/oauth/slack/callback      # for slack
# ...one per provider
```

Replace `{CONVEX_SITE_URL}` with the actual deployment URL, e.g.
`https://happy-animal-123.convex.site`.

Programmatic access: `oauthClient.getRedirectUri("google")` returns the correct
URI based on the current `usePerProviderCallbacks` setting.

---

## Registering providers

Providers are defined in app code when constructing `OAuthClient`. They are
not stored in the database and there is no runtime mutation to add one. This
keeps provider credentials under source control with the app that owns them
(sourced from environment variables in production) instead of scattered across
database writes.

```ts
// convex/oauthSetup.ts
import { OAuthClient } from "third-party-oauth";

import { components } from "./_generated/api";

export const oauthClient = new OAuthClient(components.thirdPartyOAuth, {
  siteUrl: process.env.CONVEX_SITE_URL!,
  afterCallbackRedirectUrl: "/",
  providers: {
    google: {
      provider: "google", // must match the key
      clientId: "env:GOOGLE_CLIENT_ID",
      clientSecret: "env:GOOGLE_CLIENT_SECRET",
      authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenEndpoint: "https://oauth2.googleapis.com/token",
      refreshEndpoint: "https://oauth2.googleapis.com/token", // optional; defaults to tokenEndpoint
      revokeEndpoint: "https://oauth2.googleapis.com/revoke", // optional
      userInfoEndpoint: "https://openidconnect.googleapis.com/v1/userinfo", // optional
      defaultScopes: ["openid", "email", "profile"],
      usePKCE: true, // optional; strongly recommended when supported
      extraAuthParams: { access_type: "offline", prompt: "consent" }, // optional
    },
  },
});
```

**Provider config fields:**

| Field                   | Type                     | Required | Description                                                                 |
| ----------------------- | ------------------------ | -------- | --------------------------------------------------------------------------- |
| `provider`              | `string`                 | yes      | Provider name; must match the key in the `providers` object.                |
| `clientId`              | `string` or `"env:NAME"` | yes      | OAuth client ID.                                                            |
| `clientSecret`          | `string` or `"env:NAME"` | yes      | OAuth client secret.                                                        |
| `authorizationEndpoint` | `string` URL             | yes      | Where the user is redirected to authorize.                                  |
| `tokenEndpoint`         | `string` URL             | yes      | Where the auth code is exchanged for tokens.                                |
| `refreshEndpoint`       | `string` URL             | no       | Defaults to `tokenEndpoint`.                                                |
| `revokeEndpoint`        | `string` URL             | no       | Used by `revokeAndDisconnect` / `revokeAndDeleteConnection`.                |
| `userInfoEndpoint`      | `string` URL             | no       | Hit during callback to populate `accountEmail` / `accountId`.               |
| `defaultScopes`         | `string[]`               | yes      | Used when the caller does not pass `scopes`.                                |
| `usePKCE`               | `boolean`                | no       | Enable RFC 7636 S256 PKCE. Strongly recommended when supported.             |
| `extraAuthParams`       | `Record<string, string>` | no       | Extra query params on the authorization URL (`prompt`, `access_type`, ...). |

**Env-var resolution.** Any field value starting with `env:` is resolved from
`process.env` at use time, e.g. `"env:GOOGLE_CLIENT_ID"` resolves to
`process.env.GOOGLE_CLIENT_ID`. Missing values fail loudly the first time the
provider is used; call `checkProviderHealth` to discover them up front.

---

## Built-in provider presets

The package exports `PROVIDER_PRESETS` from `third-party-oauth/react` with
pre-configured endpoints for: **google, github, microsoft, slack, discord,
facebook, linkedin, spotify, twitch, dropbox**.

Each preset contains: `authorizationEndpoint`, `tokenEndpoint`,
`refreshEndpoint?`, `revokeEndpoint?`, `userInfoEndpoint?`, `defaultScopes`
(comma-separated string), `usePKCE`.

The admin-panel form uses these for autocomplete. They can also be used
programmatically:

```ts
import { PROVIDER_PRESETS } from "third-party-oauth/react";

const google = PROVIDER_PRESETS["google"];
// google.authorizationEndpoint === "https://accounts.google.com/o/oauth2/v2/auth"
// google.tokenEndpoint === "https://oauth2.googleapis.com/token"
// google.defaultScopes === "openid, email, profile"
// google.usePKCE === true
```

---

## Using the OAuth flow (application code)

### 1. Generate an authorization URL

Call this from a Convex mutation. The frontend redirects the browser to the
returned URL.

```ts
import { v } from "convex/values";

// convex/myFeature.ts
import { mutation } from "./_generated/server";
import { oauthClient } from "./oauthSetup";

export const startGoogleConnect = mutation({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => {
    return await oauthClient.getAuthorizationUrl(ctx, {
      userId,
      provider: "google",
      // Optional: override the provider's defaultScopes for this request.
      scopes: ["openid", "email", "https://www.googleapis.com/auth/calendar.readonly"],
      // Optional: provider-specific extra query params on the authorize URL.
      extraParams: { access_type: "offline", prompt: "consent" },
      // Optional: pre-fill which account Google should propose.
      loginHint: "user@example.com",
    });
  },
});
```

The frontend then does:

```ts
const url = await convex.mutation(api.myFeature.startGoogleConnect, { userId });
window.location.href = url;
```

### 2. Callback handling (automatic)

After the user authorizes, the provider redirects back to your callback URL.
The handler registered by `registerRoutes` / `registerProviderRoute`:

1. Validates the CSRF state parameter.
2. Exchanges the authorization code for tokens.
3. Optionally hits `userInfoEndpoint` to populate `accountEmail` / `accountId`.
4. Stores the access token (and refresh token, if returned) in the component
   database.
5. Redirects the user to `afterCallbackRedirectUrl`.

No application code is needed for this step.

### 3. Use the access token

Call this from a Convex **action** (it makes outbound HTTP requests to refresh
expired tokens).

```ts
import { v } from "convex/values";

// convex/myFeature.ts
import { action } from "./_generated/server";
import { oauthClient } from "./oauthSetup";

export const fetchCalendar = action({
  args: { userId: v.string() },
  handler: async (ctx, { userId }) => {
    const result = await oauthClient.getValidToken(ctx, {
      userId,
      provider: "google",
    });

    if (!result.success) {
      // result.errorCode in:
      //   "TOKEN_NOT_FOUND" | "AMBIGUOUS_ACCOUNT" |
      //   "TOKEN_EXPIRED_NO_REFRESH" | "PROVIDER_NOT_FOUND" |
      //   "TOKEN_REFRESH_IN_PROGRESS" | "TOKEN_REFRESH_FAILED"
      throw new Error(`OAuth: ${result.errorCode}: ${result.error}`);
    }

    const res = await fetch("https://www.googleapis.com/calendar/v3/calendars/primary/events", {
      headers: { Authorization: `Bearer ${result.accessToken}` },
    });
    return await res.json();
  },
});
```

`getValidToken` automatically refreshes expired tokens using the stored refresh
token, with single-flight locking so concurrent callers do not stampede the
provider's token endpoint. It does not throw for expected failures — check
`result.success` and branch on `result.errorCode`.

### Listing connections

```ts
// In a query handler:
const connections = await oauthClient.listConnections(ctx, { userId });
// Array<{
//   provider: string,
//   accountEmail?: string,
//   accountId?: string,
//   scope: string,
//   expiresAt: number,
//   connected: true,
//   hasRefreshToken: boolean,
// }>
//
// May contain multiple entries per provider when the user connected several
// accounts. See "Multi-account support" below.
```

---

## Multi-account support

A single `userId` can connect multiple accounts at the same provider — for
example, both `personal@gmail.com` and `work@company.com` to `google`. Tokens
are uniquely identified by `(userId, provider, accountEmail)`.

**Single-account integrations need no code changes.** The `accountEmail`
parameter is optional. If a user only ever has one account per provider, every
operation works without specifying it.

**Multi-account integrations must pass `accountEmail`.** When a user has
multiple accounts and you call `getValidToken`, `getTokenInfo`, `disconnect`,
`revokeAndDisconnect`, or `updateWebhookInfo` without `accountEmail`, the
operation throws / returns `AMBIGUOUS_ACCOUNT`.

### Connecting a second account

Use `loginHint` to direct the authorization flow to a specific email address
in the provider's UI:

```ts
const url = await oauthClient.getAuthorizationUrl(ctx, {
  userId,
  provider: "google",
  loginHint: "work@company.com",
});
```

After authorization, the token is stored under
`(userId, "google", "work@company.com")` alongside any existing Google token
for that user.

### Shareable authorization URLs

The OAuth callback is unauthenticated (it always was — it has to be, since the
provider does the redirect). You can therefore generate a long-lived URL and
send it to the user to open in a different browser session:

```ts
import { SHAREABLE_STATE_TTL_MS } from "third-party-oauth";

const url = await oauthClient.getAuthorizationUrl(ctx, {
  userId,
  provider: "google",
  loginHint: "work@company.com",
  stateTtlMs: SHAREABLE_STATE_TTL_MS, // 1 hour instead of 10 minutes
});
```

The maximum TTL is 24 hours; the library clamps any larger value. Extending the
TTL widens the replay window for an intercepted URL — use it only when the use
case requires it.

### Disconnecting a specific account

```ts
await oauthClient.disconnect(ctx, {
  userId,
  provider: "google",
  accountEmail: "work@company.com",
});
```

### Webhooks and multi-account

`getTokenByWebhookChannel` returns `accountEmail`. Pass it through to the
follow-up `getValidToken` / `updateWebhookInfo` call so the right account is
used.

For full migration notes from a pre-multi-account version of the component
(including `listConnections` return-type changes and step-by-step migration),
see [MIGRATION.md](./MIGRATION.md).

---

## Webhook integration (provider push notifications)

Providers that support push notifications (Google Pub/Sub, Gmail watch, Slack
event subscriptions, etc.) can deliver callbacks to your Convex deployment.
The component provides three primitives:

```ts
// convex/http.ts
import { httpRouter } from "convex/server";

import { oauthClient } from "./oauthSetup";

const http = httpRouter();

oauthClient.registerRoutes(http);

oauthClient.registerWebhookRoute(
  http,
  async (ctx, request, client) => {
    const channelId = request.headers.get("X-Goog-Channel-ID");
    if (!channelId) return new Response("missing channel id", { status: 400 });

    const connection = await client.getTokenByWebhookChannel(ctx, {
      webhookChannelId: channelId,
    });
    if (!connection) return new Response("unknown channel", { status: 404 });

    // Dispatch to your own action with connection.userId, connection.provider,
    // and connection.accountEmail.
    await ctx.runAction(api.gmail.handleWebhookDelivery, {
      userId: connection.userId,
      provider: connection.provider,
      accountEmail: connection.accountEmail,
    });
    return new Response("ok", { status: 200 });
  },
  { path: "/oauth/webhook" }, // default; override if you need a different path
);

export default http;
```

After creating a subscription at the provider (e.g. Gmail `users.watch`), save
the returned channel ID on the connection so future deliveries can be routed:

```ts
// In a Convex action after calling the provider's watch/subscribe API:
await oauthClient.updateWebhookInfo(ctx, {
  userId,
  provider: "google",
  accountEmail: "user@gmail.com", // required if the user has multiple google accounts
  webhookChannelId: providerResponse.id,
  webhookExpiration: providerResponse.expiration,
});
```

**Gmail is a different delivery shape.** The example above matches Calendar/Drive-
style push, which POSTs directly to your endpoint with an `X-Goog-Channel-ID`
header. Gmail's `users.watch` instead relays through a Cloud Pub/Sub push
subscription: your endpoint receives a Pub/Sub envelope
(`{ message: { data: <base64>, ... }, subscription }`) whose decoded `data` is
`{ emailAddress, historyId }` — no channel-id header at all. Use `emailAddress`
as the `webhookChannelId` you pass to `updateWebhookInfo` so
`getTokenByWebhookChannel` still resolves the connection; write your own route
(not `registerWebhookRoute`, which expects the header) to parse the body and
verify the Pub/Sub-signed JWT instead.

Gmail notifications only carry a `historyId`, not the actual change — you fetch
the change yourself via `users.history.list({ startHistoryId })`. Persist the
returned `historyId` as the cursor for next time:

```ts
await oauthClient.updateWebhookCursor(ctx, {
  userId,
  provider: "google",
  accountEmail: "user@gmail.com",
  webhookCursor: newHistoryId,
});
```

`getTokenByWebhookChannel` and `getTokenInfo` both return the current
`webhookCursor` so you can read back the last-processed position.

---

## Disconnecting

```ts
// Mutation: drop the local token only.
await oauthClient.disconnect(ctx, {
  userId,
  provider: "google",
  accountEmail: "work@company.com", // required for multi-account
});

// Action: revoke at the provider, then drop the local token. Returns
// { revoked: boolean, deleted: boolean, error?, errorCode?, accountEmails? }.
await oauthClient.revokeAndDisconnect(ctx, {
  userId,
  provider: "google",
  accountEmail: "work@company.com",
});
```

`revokeAndDisconnect` short-circuits with `errorCode: "AMBIGUOUS_ACCOUNT"`
without contacting the provider when `accountEmail` is omitted for a
multi-account user — this prevents revoking the wrong account at the provider.

---

## Admin panel (React)

Mount the admin panel in your React app. It provides a UI for browsing
providers, viewing connections, running health checks, testing tokens against
real provider APIs, and forcing a refresh.

```tsx
import { OAuthAdminPanel } from "third-party-oauth/react";

import { api } from "../convex/_generated/api";

function OAuthAdmin() {
  return (
    <OAuthAdminPanel
      api={api.oauthAdmin}
      siteUrl="https://happy-animal-123.convex.site"
      usePerProviderCallbacks={false}
    />
  );
}
```

**Props:**

| Prop                      | Type                                            | Description                                                                                      |
| ------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `api`                     | the object exported from `convex/oauthAdmin.ts` | Required. Pass `api.oauthAdmin`.                                                                 |
| `siteUrl`                 | `string`                                        | Optional. Your `CONVEX_SITE_URL`. Enables the redirect-URI display with copy button.             |
| `usePerProviderCallbacks` | `boolean`                                       | Optional. Must match the setting in `oauthSetup.ts`. Controls the displayed redirect URI format. |
| `className`               | `string`                                        | Optional. CSS class on the root `<div>`.                                                         |
| `apiTestConfigs`          | per-provider object map (see below)             | Optional. Adds buttons that call provider APIs with the stored token to verify it works.         |

**Tabs:**

1. **Providers** — list, view detail, run "Test OAuth Flow."
2. **Connections** — view all user connections, filter by provider, disconnect
   individual connections, force a refresh.
3. **Health** — run configuration health checks against providers (validates
   env vars, reaches the authorization endpoint, etc.).

**`apiTestConfigs` shape (JSON-friendly):**

```json
{
  "google": {
    "calendar_events": {
      "name": "Calendar Events",
      "url": "https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=10&timeMin={now_iso}&orderBy=startTime&singleEvents=true"
    }
  },
  "github": {
    "viewer": "https://api.github.com/user",
    "emails": "https://api.github.com/user/emails"
  }
}
```

Each key becomes a button on the connection-detail page. When clicked, the UI
calls the `testProviderApi` action with the stored OAuth token, so you can
verify a token is valid against real provider endpoints without hardcoding
URLs in this package.

---

## App-owned config file (optional pattern)

If you'd rather keep provider definitions in a JSON file than inline them in
`convex/oauthSetup.ts`, load the file at module scope and pass the result into
the constructor:

```ts
// convex/oauthSetup.ts
import { OAuthClient } from "third-party-oauth";

import { components } from "./_generated/api";
import providers from "./thirdparty.config.json" assert { type: "json" };

export const oauthClient = new OAuthClient(components.thirdPartyOAuth, {
  siteUrl: process.env.CONVEX_SITE_URL!,
  providers: providers.providers,
});
```

This repo includes an example file at
[`thirdparty.config.json.example`](./thirdparty.config.json.example). The
`apiTestConfigs` field in that file is separate from provider definitions and
is passed directly into `OAuthAdminPanel` as a prop.

---

## Error handling

The component exports a single error class plus a string-literal union of
codes:

```ts
import { OAuthError, type OAuthErrorCode } from "third-party-oauth";
```

`OAuthError` extends `Error` with:

```ts
{
  code: OAuthErrorCode,
  provider?: string,
  step?: string,
  httpStatus?: number,
  responseBody?: string,
}
```

Every `OAuthError` is logged via `console.error` before throwing, so failures
appear in the Convex dashboard logs even if the caller swallows them.

**`OAuthErrorCode` values:**

| Code                        | Meaning                                                                                          |
| --------------------------- | ------------------------------------------------------------------------------------------------ |
| `PROVIDER_NOT_FOUND`        | Caller named a provider that is not in `providers` in `oauthSetup.ts`.                           |
| `STATE_INVALID`             | Callback's `state` is unknown / consumed / expired. Likely CSRF, replay, or browser back-button. |
| `CALLBACK_MISSING_PARAMS`   | The provider redirected to the callback without a `code` or `state` parameter.                   |
| `CALLBACK_PROVIDER_ERROR`   | The provider redirected with `error=...` (user denied, scope rejected, etc.).                    |
| `TOKEN_EXCHANGE_FAILED`     | Provider rejected the auth code at `tokenEndpoint`.                                              |
| `TOKEN_REFRESH_FAILED`      | Provider rejected the refresh token; the user typically must reconnect.                          |
| `TOKEN_NOT_FOUND`           | No stored token for `(userId, provider)`. User needs to connect.                                 |
| `TOKEN_EXPIRED_NO_REFRESH`  | Stored token is expired and no refresh token is available.                                       |
| `TOKEN_REFRESH_IN_PROGRESS` | Concurrent refresh detected; retry shortly. Single-flight lock is doing its job.                 |
| `AMBIGUOUS_ACCOUNT`         | Multi-account user; caller did not pass `accountEmail`.                                          |
| `REVOKE_FAILED`             | Provider rejected the revoke request.                                                            |
| `INVALID_CONFIGURATION`     | Provider config is malformed (e.g., bad redirect target).                                        |
| `RATE_LIMITED`              | The optional `rateLimit.check` hook returned `false`.                                            |

**`getValidToken` does not throw** for expected failures. It returns
`{ success: false, error, errorCode, provider }` with `errorCode` narrowed to
the codes above that can occur during token retrieval/refresh.

**Common pattern:**

```ts
const result = await oauthClient.getValidToken(ctx, { userId, provider });

if (!result.success) {
  switch (result.errorCode) {
    case "TOKEN_NOT_FOUND":
    case "TOKEN_EXPIRED_NO_REFRESH":
    case "TOKEN_REFRESH_FAILED":
      // Surface a "reconnect this provider" UI.
      return { needsReconnect: true };
    case "AMBIGUOUS_ACCOUNT":
      // Surface an account picker.
      return { accountPickerRequired: true };
    case "TOKEN_REFRESH_IN_PROGRESS":
      // Retry after a short delay.
      throw new Error("retry");
    default:
      throw new Error(`OAuth ${result.errorCode}: ${result.error}`);
  }
}
```

---

## Rate limiting

The component does not bundle a rate-limit counter, but `OAuthClient` accepts
an optional `rateLimit` hook called before `getAuthorizationUrl` and before
the token exchange inside `handleOAuthCallback`. Plug in your own counter and
return `false` to reject. On rejection the client throws `OAuthError` with
`code: "RATE_LIMITED"`, and the HTTP callback returns status 429.

Example with [`@convex-dev/rate-limiter`](https://www.npmjs.com/package/@convex-dev/rate-limiter):

```ts
import { RateLimiter, MINUTE } from "@convex-dev/rate-limiter";
// convex/oauthSetup.ts
import { OAuthClient } from "third-party-oauth";

import { components } from "./_generated/api";

const limiter = new RateLimiter(components.rateLimiter, {
  oauthAuthorize: { kind: "fixed window", rate: 30, period: MINUTE },
  oauthCallback: { kind: "fixed window", rate: 60, period: MINUTE },
});

export const oauthClient = new OAuthClient(components.thirdPartyOAuth, {
  siteUrl: process.env.CONVEX_SITE_URL!,
  providers: {/* ... */},
  rateLimit: {
    check: async (ctx, { userId, operation }) => {
      const name = operation === "authorizationUrl" ? "oauthAuthorize" : "oauthCallback";
      const { ok } = await limiter.limit(ctx, name, { key: userId ?? "anon" });
      return ok;
    },
  },
});
```

The `operation` is `"authorizationUrl"` for the pre-`getAuthorizationUrl` check
and `"callback"` for the pre-token-exchange check on the callback path.

---

## Database schema

The component owns two tables in its isolated component database. You do not
write to them directly; they are documented here so you understand what is
stored where.

**`oauthTokens`** — one row per `(userId, provider, accountEmail)`:

| Field                | Type      | Notes                                                                                                                                             |
| -------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `userId`             | `string`  | Your app's user identifier (any string).                                                                                                          |
| `provider`           | `string`  | Matches a key in your `providers` config.                                                                                                         |
| `accountEmail`       | `string?` | Populated from `userInfoEndpoint` when available.                                                                                                 |
| `accountId`          | `string?` | Provider-specific account ID, when available.                                                                                                     |
| `accessToken`        | `string`  | Bearer token.                                                                                                                                     |
| `refreshToken`       | `string?` | When the provider returns one.                                                                                                                    |
| `tokenType`          | `string`  | Usually `"Bearer"`.                                                                                                                               |
| `scope`              | `string`  | Granted scope, space-separated.                                                                                                                   |
| `expiresAt`          | `number`  | Epoch ms.                                                                                                                                         |
| `webhookChannelId`   | `string?` | Set via `updateWebhookInfo`.                                                                                                                      |
| `webhookExpiration`  | `number?` | Epoch ms.                                                                                                                                         |
| `webhookCursor`      | `string?` | Opaque incremental-sync cursor, set via `updateWebhookCursor` (Gmail `historyId`, Calendar `syncToken`, ...). Never interpreted by the component. |
| `refreshAttemptedAt` | `number?` | Single-flight lock timestamp.                                                                                                                     |
| `lastRefreshError`   | `string?` | Scrubbed of token-like values.                                                                                                                    |
| `lastRefreshErrorAt` | `number?` |                                                                                                                                                   |
| `rawTokenResponse`   | `string?` | No longer written; kept for backwards-compat reads.                                                                                               |

**`oauthStates`** — ephemeral CSRF state tokens, one per in-flight authorization.
Cleaned up by a built-in cron when expired.

| Field            | Type      | Notes                                                   |
| ---------------- | --------- | ------------------------------------------------------- |
| `state`          | `string`  | 256-bit random.                                         |
| `userId`         | `string`  | The user the resulting token will be stored under.      |
| `provider`       | `string`  |                                                         |
| `scopes`         | `string`  | Comma-separated.                                        |
| `redirectUri`    | `string`  | Mirror of what was sent to the provider.                |
| `codeVerifier`   | `string?` | Set when `usePKCE` is true.                             |
| `metadata`       | `string?` | Caller-supplied opaque payload.                         |
| `providerConfig` | `string`  | Snapshot of the provider config at authorize time.      |
| `loginHint`      | `string?` | Sanitized; ASCII control chars stripped, capped at 256. |
| `expiresAt`      | `number`  | Epoch ms; 10 min default, up to 24 hr via `stateTtlMs`. |

---

## OAuthClient full API reference

Constructor: `new OAuthClient(component, options)`.

**`OAuthClientOptions`:**

| Property                   | Type                   | Required | Default             | Description                                                           |
| -------------------------- | ---------------------- | -------- | ------------------- | --------------------------------------------------------------------- |
| `siteUrl`                  | `string`               | yes      | —                   | Convex HTTP-actions URL (`CONVEX_SITE_URL`).                          |
| `providers`                | `OAuthProviderConfigs` | yes      | —                   | Map of provider configs. Required for any flow that uses a provider.  |
| `callbackPath`             | `string`               | no       | `"/oauth/callback"` | Path for the shared callback route.                                   |
| `afterCallbackRedirectUrl` | `string`               | no       | `siteUrl`           | Post-callback redirect. `{provider}` is replaced at runtime.          |
| `usePerProviderCallbacks`  | `boolean`              | no       | `false`             | Use `/oauth/{provider}/callback` instead of the shared callback path. |
| `rateLimit`                | `RateLimitHook`        | no       | none                | Pre-flight check for `authorizationUrl` and `callback` operations.    |

**Methods:**

| Method                                                 | Convex context | Description                                                                          |
| ------------------------------------------------------ | -------------- | ------------------------------------------------------------------------------------ |
| `getAuthorizationUrl(ctx, args)`                       | mutation       | Generate auth URL to start the OAuth flow.                                           |
| `getValidToken(ctx, args)`                             | action         | Get a valid access token, auto-refreshing when expired.                              |
| `getTokenInfo(ctx, args)`                              | query          | Get connection info (no raw tokens).                                                 |
| `listConnections(ctx, args)`                           | query          | List a user's connected providers (multiple entries per provider possible).          |
| `listProviders(ctx)`                                   | query          | List configured providers (no secrets exposed).                                      |
| `disconnect(ctx, args)`                                | mutation       | Remove a user's connection to a provider (and account, when given).                  |
| `revokeAndDisconnect(ctx, args)`                       | action         | Revoke at the provider, then disconnect.                                             |
| `listAllConnections(ctx, args?)`                       | query          | Admin: list all connections (optional `provider` filter).                            |
| `listAllConnectionsPaginated(ctx, args)`               | query          | Admin: paginated variant for large deployments.                                      |
| `getProviderStats(ctx)`                                | query          | Admin: per-provider aggregate stats.                                                 |
| `checkProviderHealth(ctx, args?)`                      | action         | Validate provider config and reachability; surfaces missing env vars.                |
| `getRedirectUri(provider?)`                            | sync           | Returns the redirect URI that the component will send.                               |
| `registerRoutes(http, options?)`                       | sync           | Register the shared callback HTTP route on `convex/http.ts`.                         |
| `registerProviderRoute(http, provider, options?)`      | sync           | Register a per-provider callback route.                                              |
| `registerAllProviderRoutes(http, providers, options?)` | sync           | Register callback routes for multiple providers in one call.                         |
| `handleOAuthCallback(ctx, request)`                    | action         | Handle a callback manually (advanced; the registration helpers wrap this).           |
| `registerWebhookRoute(http, handler, options?)`        | sync           | Register a webhook receiver HTTP route.                                              |
| `updateWebhookInfo(ctx, args)`                         | mutation       | Store webhook channel info on a connection.                                          |
| `updateWebhookCursor(ctx, args)`                       | mutation       | Store an opaque incremental-sync cursor on a connection (Gmail `historyId`, ...).    |
| `getTokenByWebhookChannel(ctx, args)`                  | query          | Look up a connection by webhook channel ID; returns `accountEmail`, `webhookCursor`. |
| `adminApi({ authorize })`                              | sync           | Returns the bag of Convex function definitions used by the React admin panel.        |

**`adminApi({ authorize })` keys** (every key is a Convex function ready to re-export):

`listProviders`, `getProvider`, `listAllConnections`, `listAllConnectionsPaginated`,
`getProviderStats`, `getTokenInfo`, `registerProvider` (always throws —
config-managed), `removeProvider`, `getAuthorizationUrl`, `deleteConnection`,
`revokeAndDeleteConnection`, `cleanupExpiredStates`, `checkProviderHealth`,
`refreshToken`, `testProviderApi`.

---

## Verification checklist

After setup, verify:

1. `convex/convex.config.ts` calls `app.use(thirdPartyOAuth)`.
2. `convex/oauthSetup.ts` exists and exports `oauthClient` with a correct
   `siteUrl` and at least one provider in `providers`.
3. `convex/http.ts` registers callback route(s) that match the
   `usePerProviderCallbacks` setting.
4. `convex/oauthAdmin.ts` re-exports the keys from `adminApi()` you actually
   use (every key if you mount the admin panel).
5. Provider env vars are set on the deployment (`npx convex env list`).
6. The redirect URI registered at the provider's developer console exactly
   matches `oauthClient.getRedirectUri("providerName")` — no trailing slash,
   correct protocol, correct path mode.
7. If you mount the admin panel, the React component receives `api.oauthAdmin`
   as the `api` prop and the same `usePerProviderCallbacks` value.

---

## Common mistakes

- **Forgetting to register HTTP routes in `convex/http.ts`.** The OAuth callback
  will 404. Most common integration error.
- **Mismatched callback mode.** Setting `usePerProviderCallbacks: true` while
  only calling `registerRoutes(http)` (or vice versa). The authorization URL
  and the registered route must use the same path pattern.
- **Wrong redirect URI at the provider.** The URI registered in the provider's
  developer console must exactly match what the component sends. Trailing
  slashes, http vs https, and case all matter.
- **Calling `getValidToken` from a mutation or query.** It must run in an
  action because it makes outbound HTTP requests.
- **Missing admin API exports.** If you mount the admin panel and forget to
  export a function from `adminApi()`, the panel crashes at runtime.
- **Overwriting `convex/http.ts`.** If the app uses Convex Auth or has other
  HTTP routes, add the OAuth routes to the existing file instead of replacing
  it.
- **Calling `getValidToken` / `getTokenInfo` without `accountEmail` after a
  user connects a second account for the same provider.** Returns
  `AMBIGUOUS_ACCOUNT`. See [Multi-account support](#multi-account-support).
- **Missing `access_type=offline` and `prompt=consent` for Google.** Without
  both, Google does not return a refresh token, so `getValidToken` fails the
  first time the access token expires.

---

## Troubleshooting

**Callback 404s.** You did not register the route in `convex/http.ts`, or the
mode does not match. Open `https://<deployment>.convex.site/oauth/callback`
directly — if you get 404, the route is missing.

**`STATE_INVALID` on callback.** The state token is missing, already
consumed, or expired. Causes: the user clicked back/forward and replayed,
the authorization took longer than `stateTtlMs` (default 10 minutes), or the
user opened the URL in a separate browser without using
`SHAREABLE_STATE_TTL_MS`. Restart the flow.

**`TOKEN_REFRESH_FAILED` always.** Either the refresh token was never issued
(Google: missing `access_type=offline` / `prompt=consent`) or the user revoked
access in the provider's account settings. Surface a reconnect UI.

**`TOKEN_REFRESH_IN_PROGRESS` once or twice.** Expected under concurrent load
— another caller acquired the single-flight lock. Retry after a short delay.

**`AMBIGUOUS_ACCOUNT` errors.** The user has more than one account connected
for that provider. Pass `accountEmail` (look it up via
`oauthClient.listConnections`).

**`PROVIDER_NOT_FOUND`.** Either the caller named a provider that is not in
`providers`, or `providers` is empty / not passed. Double-check the
`oauthSetup.ts` `providers` map keys match the strings you pass at the call
site.

**Health tab shows `missingEnvVars`.** Run `npx convex env set NAME ...` for
each missing variable, then push your deployment.

**Tokens get scrambled or attached to the wrong user.** You probably reused a
`userId` value across users (e.g. defaulted to `"anonymous"`). The `userId`
must uniquely identify the human/account; tokens are stored under it.

**Admin panel renders blank or throws "missing function".** A function from
`adminApi()` is not exported in `convex/oauthAdmin.ts`. Either re-export it,
or stop using whichever feature in the panel calls it.

---

## Security considerations

The component ships secure defaults but a few things are the consuming app's
responsibility.

- **PKCE.** Enable `usePKCE: true` on every provider that supports it (Google,
  Microsoft, Slack, Twitch, and most modern providers do). The component
  implements the full RFC 7636 S256 flow when this flag is set. See
  `tests/pkce.test.ts` for the verified RFC test vector.
- **State (CSRF).** The component generates a 256-bit random state token per
  authorization URL, stores it with a 10-minute TTL (configurable up to 24
  hours via `stateTtlMs`), and consumes it exactly once on callback. No app
  work required.
- **`afterCallbackRedirectUrl`.** Relative paths (`/`, `/settings`) and absolute
  `http(s)` URLs are accepted. Protocol-relative (`//evil.com`) and non-http
  schemes (`javascript:`, `data:`, `file:`) are rejected at `OAuthClient`
  construction. Do not source this value from user input.
- **Token storage.** Tokens are stored in the Convex database, which is
  encrypted at rest by the Convex platform. The component does not add an
  additional encryption layer. `rawTokenResponse` is no longer written by the
  callback handler; existing rows with the field set remain valid but nothing
  in the component reads them.
- **Error bodies.** Provider response bodies included in error messages and in
  the persisted `lastRefreshError` field are scrubbed for `access_token`,
  `refresh_token`, `id_token`, `client_secret`, and `assertion` values before
  they reach logs or the database.
- **`loginHint`.** ASCII control characters (CR, LF, NUL, tab, ...) are
  stripped and the value is capped at 256 characters before being set as the
  `login_hint` OAuth param, persisted, or logged.
- **Rate limiting.** The component does not bundle a rate-limit counter, but
  `OAuthClient` accepts an optional `rateLimit` hook. See
  [Rate limiting](#rate-limiting).
- **Open redirect.** `afterCallbackRedirectUrl` is app-configured, not
  request-derived — the component does not redirect to URLs taken from
  request parameters.
- **Admin API.** `adminApi()` requires an `authorize` hook that gates every
  admin function. `getProvider` returns a masked client secret, and
  `getAuthorizationUrl` rejects any `redirectUri` other than the app's own
  OAuth callback URL.

---

## Local development and testing

**Run the tests:**

```bash
npm install
npm run test
```

The suite covers PKCE, state-token lifecycle, refresh single-flight locking,
multi-account routing, error scrubbing, and the rate-limit hook.
`tests/component.test.ts` runs the real component functions against
`convex-test`'s in-memory backend (no live Convex deployment required).

**Type-check source and tests:**

```bash
npm run typecheck
```

**Testing your app with this component:** register it with `convex-test`
through the `third-party-oauth/test` export:

```ts
import { convexTest } from "convex-test";
import thirdPartyOAuthTest from "third-party-oauth/test";

const t = convexTest(schema, modules);
thirdPartyOAuthTest.register(t); // instance name defaults to "thirdPartyOAuth"
```

**Format and lint:**

```bash
npm run fmt:check
npm run lint
```

**Local Convex deployment:** install the Convex CLI and run
`npx convex dev --typecheck-components` from this repo. The example app under
`example/` is a working consumer; see [Example app](#example-app).

---

## Example app

A working integration lives under `example/`. It demonstrates:

- Component registration (`example/convex/convex.config.ts`)
- Client setup (`example/convex/oauthSetup.ts`)
- HTTP route registration (`example/convex/http.ts`)
- Admin API re-export (`example/convex/oauthAdmin.ts`)
- React admin panel mounting (`example/src/pages/Admin.tsx`)
- A user-facing "connections" page (`example/src/pages/oauth-demo/`)

To run it locally:

```bash
cd example
npm install
npx convex dev          # in one terminal — pushes the schema + sets CONVEX_URL
npm run dev             # in another — starts Vite on http://localhost:5173
```

Then set provider env vars on the example deployment:

```bash
npx convex env set GOOGLE_CLIENT_ID "..."
npx convex env set GOOGLE_CLIENT_SECRET "..."
```

Add `https://<example-deployment>.convex.site/oauth/callback` as an authorized
redirect URI in your Google OAuth app, then sign in to the example app and
visit the OAuth demo page.

The example app uses [Convex Auth](https://labs.convex.dev/auth) for end-user
authentication. To restrict who can sign in, edit
`example/convex/auth.ts` and add allowed emails or domains. See the comments
in that file.

---

## License

See [LICENSE](./LICENSE) (or the `license` field in `package.json` if no
LICENSE file is present).
