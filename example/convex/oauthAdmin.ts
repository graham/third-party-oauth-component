import { oauthClient } from "./oauthSetup";

export const {
  listProviders,
  listAllConnections,
  getProviderStats,
  getTokenInfo,
  deleteConnection,
  revokeAndDeleteConnection,
  cleanupExpiredStates,
  checkProviderHealth,
  refreshToken,
} = oauthClient.adminApi();
