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
export declare const PROVIDER_PRESETS: Record<string, ProviderPreset>;
//# sourceMappingURL=providerPresets.d.ts.map