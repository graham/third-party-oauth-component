declare const _default: import("convex/server").SchemaDefinition<{
    oauthTokens: import("convex/server").TableDefinition<import("convex/values").VObject<{
        refreshToken?: string | undefined;
        rawTokenResponse?: string | undefined;
        accountEmail?: string | undefined;
        accountId?: string | undefined;
        providerConfig?: string | undefined;
        webhookChannelId?: string | undefined;
        webhookExpiration?: number | undefined;
        webhookCursor?: string | undefined;
        refreshAttemptedAt?: number | undefined;
        lastRefreshError?: string | undefined;
        lastRefreshErrorAt?: number | undefined;
        userId: string;
        provider: string;
        accessToken: string;
        tokenType: string;
        scope: string;
        expiresAt: number;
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
    }, "required", "userId" | "provider" | "accessToken" | "refreshToken" | "tokenType" | "scope" | "expiresAt" | "rawTokenResponse" | "accountEmail" | "accountId" | "providerConfig" | "webhookChannelId" | "webhookExpiration" | "webhookCursor" | "refreshAttemptedAt" | "lastRefreshError" | "lastRefreshErrorAt">, {
        by_user_provider: ["userId", "provider", "_creationTime"];
        by_user_provider_account: ["userId", "provider", "accountEmail", "_creationTime"];
        by_webhook_channel: ["webhookChannelId", "_creationTime"];
    }, {}, {}>;
    oauthStates: import("convex/server").TableDefinition<import("convex/values").VObject<{
        codeVerifier?: string | undefined;
        metadata?: string | undefined;
        loginHint?: string | undefined;
        userId: string;
        provider: string;
        expiresAt: number;
        providerConfig: string;
        state: string;
        scopes: string;
        redirectUri: string;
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
    }, "required", "userId" | "provider" | "expiresAt" | "providerConfig" | "state" | "scopes" | "redirectUri" | "codeVerifier" | "metadata" | "loginHint">, {
        by_state: ["state", "_creationTime"];
        by_expires: ["expiresAt", "_creationTime"];
    }, {}, {}>;
}, true>;
export default _default;
//# sourceMappingURL=schema.d.ts.map