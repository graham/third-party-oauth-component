import type { TestConvexRoot } from "convex-test";
import type { ComponentApi } from "./component/_generated/component.js";
/**
 * Register this component with a `convex-test` instance.
 *
 * ```ts
 * import thirdPartyOAuthTest from "third-party-oauth/test";
 * const t = convexTest(schema, modules);
 * thirdPartyOAuthTest.register(t);
 * ```
 */
export declare function register(t: TestConvexRoot<any>, name?: string): ComponentApi;
declare const _default: {
    register: typeof register;
    schema: import("convex/server").SchemaDefinition<{
        oauthTokens: import("convex/server").TableDefinition<import("convex/values").VObject<{
            accessToken: string;
            accountEmail?: string | undefined;
            accountId?: string | undefined;
            expiresAt: number;
            lastRefreshError?: string | undefined;
            lastRefreshErrorAt?: number | undefined;
            provider: string;
            providerConfig?: string | undefined;
            rawTokenResponse?: string | undefined;
            refreshAttemptedAt?: number | undefined;
            refreshToken?: string | undefined;
            scope: string;
            tokenType: string;
            userId: string;
            webhookChannelId?: string | undefined;
            webhookCursor?: string | undefined;
            webhookExpiration?: number | undefined;
        }, {
            userId: import("convex/values").VString<string, "required">;
            provider: import("convex/values").VString<string, "required">;
            accessToken: import("convex/values").VString<string, "required">;
            refreshToken: import("convex/values").VString<string | undefined, "optional">;
            tokenType: import("convex/values").VString<string, "required">;
            scope: import("convex/values").VString<string, "required">;
            expiresAt: import("convex/values").VFloat64<number, "required">;
            rawTokenResponse: import("convex/values").VString<string | undefined, "optional">;
            accountEmail: import("convex/values").VString<string | undefined, "optional">;
            accountId: import("convex/values").VString<string | undefined, "optional">;
            providerConfig: import("convex/values").VString<string | undefined, "optional">;
            webhookChannelId: import("convex/values").VString<string | undefined, "optional">;
            webhookExpiration: import("convex/values").VFloat64<number | undefined, "optional">;
            webhookCursor: import("convex/values").VString<string | undefined, "optional">;
            refreshAttemptedAt: import("convex/values").VFloat64<number | undefined, "optional">;
            lastRefreshError: import("convex/values").VString<string | undefined, "optional">;
            lastRefreshErrorAt: import("convex/values").VFloat64<number | undefined, "optional">;
        }, "required", "accessToken" | "accountEmail" | "accountId" | "expiresAt" | "lastRefreshError" | "lastRefreshErrorAt" | "provider" | "providerConfig" | "rawTokenResponse" | "refreshAttemptedAt" | "refreshToken" | "scope" | "tokenType" | "userId" | "webhookChannelId" | "webhookCursor" | "webhookExpiration">, {
            by_provider: ["provider", "_creationTime"];
            by_user_provider: ["userId", "provider", "_creationTime"];
            by_user_provider_account: ["userId", "provider", "accountEmail", "_creationTime"];
            by_webhook_channel: ["webhookChannelId", "_creationTime"];
        }, {}, {}>;
        oauthStates: import("convex/server").TableDefinition<import("convex/values").VObject<{
            codeVerifier?: string | undefined;
            expiresAt: number;
            loginHint?: string | undefined;
            metadata?: string | undefined;
            provider: string;
            providerConfig: string;
            redirectUri: string;
            scopes: string;
            state: string;
            userId: string;
        }, {
            state: import("convex/values").VString<string, "required">;
            userId: import("convex/values").VString<string, "required">;
            provider: import("convex/values").VString<string, "required">;
            scopes: import("convex/values").VString<string, "required">;
            redirectUri: import("convex/values").VString<string, "required">;
            codeVerifier: import("convex/values").VString<string | undefined, "optional">;
            metadata: import("convex/values").VString<string | undefined, "optional">;
            providerConfig: import("convex/values").VString<string, "required">;
            expiresAt: import("convex/values").VFloat64<number, "required">;
            loginHint: import("convex/values").VString<string | undefined, "optional">;
        }, "required", "codeVerifier" | "expiresAt" | "loginHint" | "metadata" | "provider" | "providerConfig" | "redirectUri" | "scopes" | "state" | "userId">, {
            by_expires: ["expiresAt", "_creationTime"];
            by_provider: ["provider", "_creationTime"];
            by_state: ["state", "_creationTime"];
        }, {}, {}>;
    }, true>;
    modules: Record<string, () => Promise<unknown>>;
};
export default _default;
//# sourceMappingURL=test.d.ts.map