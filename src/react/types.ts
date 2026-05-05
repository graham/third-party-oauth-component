import type { FunctionReference } from "convex/server";

export interface ProviderInfo {
  provider: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  refreshEndpoint?: string;
  revokeEndpoint?: string;
  defaultScopes: string[];
  usePKCE?: boolean;
  missingEnvVars?: Array<{ field: string; envVar: string }>;
}

export interface ProviderDetail {
  provider: string;
  clientId: string;
  clientSecret: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  refreshEndpoint?: string;
  revokeEndpoint?: string;
  userInfoEndpoint?: string;
  defaultScopes: string[];
  usePKCE?: boolean;
  missingEnvVars?: Array<{ field: string; envVar: string }>;
}

export interface ConnectionInfo {
  userId: string;
  provider: string;
  accountEmail?: string;
  accountId?: string;
  scope: string;
  expiresAt: number;
  hasRefreshToken: boolean;
}

export interface ProviderStats {
  provider: string;
  totalConnections: number;
  expiredCount: number;
  withRefreshToken: number;
}

export interface HealthCheckResult {
  provider: string;
  status: "ok" | "warning" | "error";
  checks: Array<{
    name: string;
    status: "pass" | "warn" | "fail";
    message: string;
  }>;
}

export type TokenInfo =
  | {
      connected: true;
      accountEmail?: string;
      scope: string;
      expiresAt: number;
      webhookChannelId?: string;
    }
  | {
      error: true;
      errorCode: "AMBIGUOUS_ACCOUNT";
      message: string;
      accountEmails: string[];
    }
  | null;

export interface RefreshTokenSuccess {
  success: true;
  accessToken: string;
  expiresAt: number;
}

export interface RefreshTokenFailure {
  success: false;
  error: string;
  errorCode?: string;
}

export type RefreshTokenResult = RefreshTokenSuccess | RefreshTokenFailure;

export interface ApiTestSuccess {
  success: true;
  data: unknown;
}

export interface ApiTestFailure {
  success: false;
  error: string;
}

export type ApiTestResult = ApiTestSuccess | ApiTestFailure;

/**
 * Args shape for the `testProviderApi` action's `testConfig` parameter.
 * Distinct from `ApiTestConfig` in `apiTestConfig.ts`, which describes a
 * panel-level API test definition (with id/name/description).
 */
export interface TestProviderApiRequest {
  method: string;
  url: string;
  bodyTemplate?: string;
  bodyTransform?: string;
  extraHeaders?: Record<string, string>;
  fieldValues?: Record<string, string>;
}

export interface PaginationOpts {
  numItems: number;
  cursor: string | null;
  endCursor?: string | null;
  maximumRowsRead?: number;
  maximumBytesRead?: number;
}

export interface PaginationResult<T> {
  page: T[];
  isDone: boolean;
  continueCursor: string;
  splitCursor?: string | null;
  pageStatus?: "SplitRecommended" | "SplitRequired" | null;
}

// Args types so consumers can satisfy validators at compile time.

export interface GetAuthorizationUrlArgs {
  userId: string;
  provider: string;
  redirectUri: string;
  scopes?: string[];
  metadata?: string;
  extraParams?: string;
}

export interface RevokeAndDeleteArgs {
  userId: string;
  provider: string;
  accountEmail?: string;
}

export interface RevokeAndDeleteResult {
  revoked: boolean;
  deleted: boolean;
  error?: string;
  errorCode?: string;
  accountEmails?: string[];
}

/**
 * Typed function references consumed by the React admin panel. The admin
 * panel calls these via the `api` prop; tightening these types flows through
 * to caller code automatically.
 *
 * `registerProvider` is retained for backwards compatibility with older admin
 * panels; it throws at runtime for config-managed providers. New integrations
 * should omit it from `convex/oauthAdmin.ts`.
 */
export interface OAuthAdminApi {
  listProviders: FunctionReference<"query", "public", Record<string, never>, ProviderInfo[]>;
  getProvider: FunctionReference<"query", "public", { provider: string }, ProviderDetail | null>;
  listAllConnections: FunctionReference<
    "query",
    "public",
    { provider?: string },
    ConnectionInfo[]
  >;
  listAllConnectionsPaginated?: FunctionReference<
    "query",
    "public",
    { paginationOpts: PaginationOpts },
    PaginationResult<ConnectionInfo>
  >;
  getProviderStats: FunctionReference<"query", "public", Record<string, never>, ProviderStats[]>;
  getTokenInfo: FunctionReference<
    "query",
    "public",
    { userId: string; provider: string; accountEmail?: string },
    TokenInfo
  >;
  // Optional: kept for backwards compatibility with older admin panels that
  // surface a "register provider" form. The handler throws at runtime for
  // config-managed providers. New integrations should omit this from the
  // `api` prop so the panel hides the form.
  registerProvider?: FunctionReference<"mutation", "public", Record<string, unknown>, never>;
  removeProvider: FunctionReference<"mutation", "public", { provider: string }, null>;
  getAuthorizationUrl: FunctionReference<
    "mutation",
    "public",
    GetAuthorizationUrlArgs & Record<string, unknown>,
    string
  >;
  deleteConnection: FunctionReference<
    "mutation",
    "public",
    { userId: string; provider: string; accountEmail?: string },
    null
  >;
  revokeAndDeleteConnection?: FunctionReference<
    "action",
    "public",
    RevokeAndDeleteArgs & Record<string, unknown>,
    RevokeAndDeleteResult
  >;
  cleanupExpiredStates: FunctionReference<"mutation", "public", Record<string, never>, number>;
  checkProviderHealth: FunctionReference<
    "action",
    "public",
    { provider?: string },
    HealthCheckResult[]
  >;
  refreshToken?: FunctionReference<
    "action",
    "public",
    { userId: string; provider: string; accountEmail?: string },
    RefreshTokenResult
  >;
  testProviderApi?: FunctionReference<
    "action",
    "public",
    {
      userId: string;
      provider: string;
      test: string;
      testConfig?: TestProviderApiRequest;
    },
    ApiTestResult
  >;
}
