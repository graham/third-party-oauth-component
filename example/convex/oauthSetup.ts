import { OAuthClient, SHAREABLE_STATE_TTL_MS } from "../../src/client/index";

export { SHAREABLE_STATE_TTL_MS as SHAREABLE_TTL };
import { components } from "./_generated/api";

export const oauthClient = new OAuthClient(components.thirdPartyOAuth, {
  siteUrl: process.env.CONVEX_SITE_URL!,
  callbackPath: "/oauth/callback",
  afterCallbackRedirectUrl: "/oauth-demo/connections",
  providers: {
    google: {
      provider: "google",
      clientId: "env:GOOGLE_CLIENT_ID",
      clientSecret: "env:GOOGLE_CLIENT_SECRET",
      authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
      tokenEndpoint: "https://oauth2.googleapis.com/token",
      refreshEndpoint: "https://oauth2.googleapis.com/token",
      revokeEndpoint: "https://oauth2.googleapis.com/revoke",
      userInfoEndpoint: "https://openidconnect.googleapis.com/v1/userinfo",
      defaultScopes: ["openid", "email", "profile"],
      extraAuthParams: {
        access_type: "offline",
        prompt: "consent",
      },
      usePKCE: true,
    },
  },
});
