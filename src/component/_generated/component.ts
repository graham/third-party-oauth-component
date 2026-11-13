/* eslint-disable */
/**
 * Generated `ComponentApi` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type { FunctionReference } from "convex/server";

/**
 * A utility for referencing a Convex component's exposed API.
 *
 * Useful when expecting a parameter like `components.myComponent`.
 * Usage:
 * ```ts
 * async function myFunction(ctx: QueryCtx, component: ComponentApi) {
 *   return ctx.runQuery(component.someFile.someQuery, { ...args });
 * }
 * ```
 */
export type ComponentApi<Name extends string | undefined = string | undefined> =
  {
    public: {
      checkProviderHealth: FunctionReference<
        "action",
        "internal",
        { provider?: string; providerConfigs: string },
        Array<{
          checks: Array<{
            message: string;
            name: string;
            status: "pass" | "warn" | "fail";
          }>;
          provider: string;
          status: "ok" | "warning" | "error";
        }>,
        Name
      >;
      cleanupExpiredStates: FunctionReference<
        "mutation",
        "internal",
        {},
        number,
        Name
      >;
      deleteConnection: FunctionReference<
        "mutation",
        "internal",
        { accountEmail?: string; provider: string; userId: string },
        null,
        Name
      >;
      exchangeCodeForTokens: FunctionReference<
        "action",
        "internal",
        { code: string; state: string },
        {
          accountEmail?: string;
          error?: string;
          errorCode?: "STATE_INVALID" | "TOKEN_EXCHANGE_FAILED";
          provider?: string;
          success: boolean;
        },
        Name
      >;
      getAuthorizationUrl: FunctionReference<
        "mutation",
        "internal",
        {
          extraParams?: string;
          loginHint?: string;
          metadata?: string;
          provider: string;
          providerConfig: string;
          redirectUri: string;
          scopes?: Array<string>;
          stateTtlMs?: number;
          userId: string;
        },
        string,
        Name
      >;
      getProvider: FunctionReference<
        "query",
        "internal",
        { provider: string; providerConfigs: string },
        {
          authorizationEndpoint: string;
          clientId: string;
          clientSecret: string;
          defaultScopes: Array<string>;
          provider: string;
          refreshEndpoint?: string;
          revokeEndpoint?: string;
          tokenEndpoint: string;
          usePKCE?: boolean;
          userInfoEndpoint?: string;
        } | null,
        Name
      >;
      getProviderStats: FunctionReference<
        "query",
        "internal",
        {},
        Array<{
          expiredCount: number;
          provider: string;
          totalConnections: number;
          withRefreshToken: number;
        }>,
        Name
      >;
      getTokenByWebhookChannel: FunctionReference<
        "query",
        "internal",
        { webhookChannelId: string },
        {
          accountEmail?: string;
          provider: string;
          userId: string;
          webhookCursor?: string;
        } | null,
        Name
      >;
      getTokenInfo: FunctionReference<
        "query",
        "internal",
        { accountEmail?: string; provider: string; userId: string },
        | {
            accountEmail?: string;
            connected: true;
            expiresAt: number;
            scope: string;
            webhookChannelId?: string;
            webhookCursor?: string;
          }
        | {
            accountEmails: Array<string>;
            error: true;
            errorCode: "AMBIGUOUS_ACCOUNT";
            message: string;
          }
        | null,
        Name
      >;
      getValidToken: FunctionReference<
        "action",
        "internal",
        {
          accountEmail?: string;
          provider: string;
          providerConfig?: string;
          userId: string;
        },
        | { accessToken: string; expiresAt: number; success: true }
        | {
            error: string;
            errorCode:
              | "TOKEN_NOT_FOUND"
              | "AMBIGUOUS_ACCOUNT"
              | "TOKEN_EXPIRED_NO_REFRESH"
              | "PROVIDER_NOT_FOUND"
              | "TOKEN_REFRESH_IN_PROGRESS"
              | "TOKEN_REFRESH_FAILED";
            success: false;
          },
        Name
      >;
      listAllConnections: FunctionReference<
        "query",
        "internal",
        { provider?: string },
        Array<{
          accountEmail?: string;
          accountId?: string;
          expiresAt: number;
          hasRefreshToken: boolean;
          provider: string;
          scope: string;
          userId: string;
        }>,
        Name
      >;
      listAllConnectionsPaginated: FunctionReference<
        "query",
        "internal",
        {
          paginationOpts: {
            cursor: string | null;
            endCursor?: string | null;
            id?: number;
            maximumBytesRead?: number;
            maximumRowsRead?: number;
            numItems: number;
          };
        },
        {
          continueCursor: string;
          isDone: boolean;
          page: Array<{
            accountEmail?: string;
            accountId?: string;
            expiresAt: number;
            hasRefreshToken: boolean;
            provider: string;
            scope: string;
            userId: string;
          }>;
          pageStatus?: "SplitRecommended" | "SplitRequired" | null;
          splitCursor?: string | null;
        },
        Name
      >;
      listConnections: FunctionReference<
        "query",
        "internal",
        { userId: string },
        Array<{
          accountEmail?: string;
          accountId?: string;
          connected: true;
          expiresAt: number;
          provider: string;
          scope: string;
        }>,
        Name
      >;
      listProviders: FunctionReference<
        "query",
        "internal",
        { providerConfigs: string },
        Array<{
          authorizationEndpoint: string;
          defaultScopes: Array<string>;
          provider: string;
          refreshEndpoint?: string;
          revokeEndpoint?: string;
          tokenEndpoint: string;
          usePKCE?: boolean;
        }>,
        Name
      >;
      registerProvider: FunctionReference<
        "mutation",
        "internal",
        { provider: string },
        string,
        Name
      >;
      removeProvider: FunctionReference<
        "mutation",
        "internal",
        { provider: string },
        null,
        Name
      >;
      revokeAndDeleteConnection: FunctionReference<
        "action",
        "internal",
        {
          accountEmail?: string;
          provider: string;
          providerConfig: string;
          userId: string;
        },
        {
          accountEmails?: Array<string>;
          deleted: boolean;
          error?: string;
          errorCode?: "AMBIGUOUS_ACCOUNT" | "REVOKE_FAILED";
          revoked: boolean;
        },
        Name
      >;
      storeTokens: FunctionReference<
        "mutation",
        "internal",
        {
          accessToken: string;
          accountEmail?: string;
          accountId?: string;
          expiresAt: number;
          provider: string;
          rawTokenResponse?: string;
          refreshToken?: string;
          scope: string;
          tokenType: string;
          userId: string;
        },
        null,
        Name
      >;
      testProviderApi: FunctionReference<
        "action",
        "internal",
        {
          provider: string;
          providerConfig?: string;
          test: string;
          testConfig?: {
            bodyTemplate?: string;
            bodyTransform?: string;
            extraHeaders?: Record<string, string>;
            fieldValues?: Record<string, string>;
            method: string;
            url: string;
          };
          userId: string;
        },
        { data: any; success: true } | { error: string; success: false },
        Name
      >;
      updateWebhookCursor: FunctionReference<
        "mutation",
        "internal",
        {
          accountEmail?: string;
          provider: string;
          userId: string;
          webhookCursor: string;
        },
        null,
        Name
      >;
      updateWebhookInfo: FunctionReference<
        "mutation",
        "internal",
        {
          accountEmail?: string;
          provider: string;
          userId: string;
          webhookChannelId: string;
          webhookExpiration: number;
        },
        null,
        Name
      >;
      validateAndConsumeState: FunctionReference<
        "mutation",
        "internal",
        { state: string },
        {
          codeVerifier?: string;
          metadata?: string;
          provider: string;
          providerConfig: string;
          redirectUri: string;
          scopes: string;
          userId: string;
        } | null,
        Name
      >;
    };
  };
