export interface OAuthProviderConfig {
    provider: string;
    clientId: string;
    clientSecret: string;
    authorizationEndpoint: string;
    tokenEndpoint: string;
    refreshEndpoint?: string;
    revokeEndpoint?: string;
    userInfoEndpoint?: string;
    defaultScopes: string[];
    extraAuthParams?: Record<string, string>;
    usePKCE?: boolean;
}
export type OAuthProviderConfigs = Record<string, OAuthProviderConfig>;
export declare function normalizeProviderName(provider: string): string;
export declare function resolveEnvValue(value: string): string;
export declare function isUnresolvedEnv(value: string): boolean;
export declare function unresolvedEnvName(value: string): string | null;
export declare function collectMissingEnvVars(config: OAuthProviderConfig): Array<{
    field: string;
    envVar: string;
}>;
export declare function normalizeProviderConfig(config: OAuthProviderConfig): OAuthProviderConfig;
export declare function normalizeProviderConfigs(configs: OAuthProviderConfigs | undefined): OAuthProviderConfigs;
export declare function getProviderConfig(configs: OAuthProviderConfigs, provider: string): OAuthProviderConfig | null;
//# sourceMappingURL=providerConfig.d.ts.map