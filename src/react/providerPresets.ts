export interface ProviderPreset {
  displayName: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  refreshEndpoint?: string;
  revokeEndpoint?: string;
  userInfoEndpoint?: string;
  defaultScopes: string;
  usePKCE: boolean;
}

export const PROVIDER_PRESETS: Record<string, ProviderPreset> = {
  google: {
    displayName: "Google",
    authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenEndpoint: "https://oauth2.googleapis.com/token",
    refreshEndpoint: "https://oauth2.googleapis.com/token",
    revokeEndpoint: "https://oauth2.googleapis.com/revoke",
    userInfoEndpoint: "https://openidconnect.googleapis.com/v1/userinfo",
    defaultScopes: "openid, email, profile",
    usePKCE: true,
  },
  github: {
    displayName: "GitHub",
    authorizationEndpoint: "https://github.com/login/oauth/authorize",
    tokenEndpoint: "https://github.com/login/oauth/access_token",
    refreshEndpoint: "https://github.com/login/oauth/access_token",
    userInfoEndpoint: "https://api.github.com/user",
    defaultScopes: "read:user, user:email",
    usePKCE: false,
  },
  microsoft: {
    displayName: "Microsoft",
    authorizationEndpoint: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    tokenEndpoint: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    refreshEndpoint: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    userInfoEndpoint: "https://graph.microsoft.com/oidc/userinfo",
    defaultScopes: "openid, email, profile",
    usePKCE: true,
  },
  slack: {
    displayName: "Slack",
    authorizationEndpoint: "https://slack.com/oauth/v2/authorize",
    tokenEndpoint: "https://slack.com/api/oauth.v2.access",
    refreshEndpoint: "https://slack.com/api/oauth.v2.access",
    userInfoEndpoint: "https://slack.com/api/users.identity",
    defaultScopes: "users:read, users:read.email",
    usePKCE: false,
  },
  discord: {
    displayName: "Discord",
    authorizationEndpoint: "https://discord.com/oauth2/authorize",
    tokenEndpoint: "https://discord.com/api/oauth2/token",
    refreshEndpoint: "https://discord.com/api/oauth2/token",
    revokeEndpoint: "https://discord.com/api/oauth2/token/revoke",
    userInfoEndpoint: "https://discord.com/api/users/@me",
    defaultScopes: "identify, email",
    usePKCE: true,
  },
  facebook: {
    displayName: "Facebook",
    authorizationEndpoint: "https://www.facebook.com/v19.0/dialog/oauth",
    tokenEndpoint: "https://graph.facebook.com/v19.0/oauth/access_token",
    refreshEndpoint: "https://graph.facebook.com/v19.0/oauth/access_token",
    userInfoEndpoint: "https://graph.facebook.com/me?fields=id,name,email",
    defaultScopes: "email, public_profile",
    usePKCE: true,
  },
  linkedin: {
    displayName: "LinkedIn",
    authorizationEndpoint: "https://www.linkedin.com/oauth/v2/authorization",
    tokenEndpoint: "https://www.linkedin.com/oauth/v2/accessToken",
    refreshEndpoint: "https://www.linkedin.com/oauth/v2/accessToken",
    userInfoEndpoint: "https://api.linkedin.com/v2/userinfo",
    defaultScopes: "openid, profile, email",
    usePKCE: true,
  },
  spotify: {
    displayName: "Spotify",
    authorizationEndpoint: "https://accounts.spotify.com/authorize",
    tokenEndpoint: "https://accounts.spotify.com/api/token",
    refreshEndpoint: "https://accounts.spotify.com/api/token",
    userInfoEndpoint: "https://api.spotify.com/v1/me",
    defaultScopes: "user-read-email, user-read-private",
    usePKCE: true,
  },
  twitch: {
    displayName: "Twitch",
    authorizationEndpoint: "https://id.twitch.tv/oauth2/authorize",
    tokenEndpoint: "https://id.twitch.tv/oauth2/token",
    refreshEndpoint: "https://id.twitch.tv/oauth2/token",
    revokeEndpoint: "https://id.twitch.tv/oauth2/revoke",
    userInfoEndpoint: "https://api.twitch.tv/helix/users",
    defaultScopes: "user:read:email",
    usePKCE: true,
  },
  dropbox: {
    displayName: "Dropbox",
    authorizationEndpoint: "https://www.dropbox.com/oauth2/authorize",
    tokenEndpoint: "https://api.dropboxapi.com/oauth2/token",
    refreshEndpoint: "https://api.dropboxapi.com/oauth2/token",
    revokeEndpoint: "https://api.dropboxapi.com/2/auth/token/revoke",
    userInfoEndpoint: "https://api.dropboxapi.com/2/users/get_current_account",
    defaultScopes: "account_info.read",
    usePKCE: true,
  },
};
