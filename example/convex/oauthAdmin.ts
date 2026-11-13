import { getAuthUserId } from "@convex-dev/auth/server";

import { oauthClient } from "./oauthSetup";

// Every function below is a public Convex endpoint, so each call is gated by
// `authorize`. Sign-in for this demo is already restricted by the allowlist in
// auth.ts; a production app should also check an admin role here.
export const {
  listProviders,
  getProvider,
  listAllConnections,
  listAllConnectionsPaginated,
  getProviderStats,
  getTokenInfo,
  removeProvider,
  getAuthorizationUrl,
  deleteConnection,
  revokeAndDeleteConnection,
  cleanupExpiredStates,
  checkProviderHealth,
  refreshToken,
  testProviderApi,
} = oauthClient.adminApi({
  authorize: async (ctx) => (await getAuthUserId(ctx)) !== null,
});
