export function normalizeProviderName(provider) {
    return provider.trim().toLowerCase();
}
const UNRESOLVED_ENV_PREFIX = "__UNSET_ENV:";
const UNRESOLVED_ENV_SUFFIX = "__";
export function resolveEnvValue(value) {
    if (value.startsWith("env:")) {
        const envKey = value.slice(4);
        const resolved = process.env[envKey];
        if (resolved === undefined) {
            return `${UNRESOLVED_ENV_PREFIX}${envKey}${UNRESOLVED_ENV_SUFFIX}`;
        }
        return resolved;
    }
    return value;
}
export function isUnresolvedEnv(value) {
    return value.startsWith(UNRESOLVED_ENV_PREFIX) && value.endsWith(UNRESOLVED_ENV_SUFFIX);
}
export function unresolvedEnvName(value) {
    if (!isUnresolvedEnv(value))
        return null;
    return value.slice(UNRESOLVED_ENV_PREFIX.length, -UNRESOLVED_ENV_SUFFIX.length);
}
export function collectMissingEnvVars(config) {
    const missing = [];
    const check = (field, value) => {
        if (value !== undefined) {
            const envName = unresolvedEnvName(value);
            if (envName)
                missing.push({ field, envVar: envName });
        }
    };
    check("clientId", config.clientId);
    check("clientSecret", config.clientSecret);
    check("authorizationEndpoint", config.authorizationEndpoint);
    check("tokenEndpoint", config.tokenEndpoint);
    check("refreshEndpoint", config.refreshEndpoint);
    check("revokeEndpoint", config.revokeEndpoint);
    check("userInfoEndpoint", config.userInfoEndpoint);
    if (config.extraAuthParams) {
        for (const [key, value] of Object.entries(config.extraAuthParams)) {
            check(`extraAuthParams.${key}`, value);
        }
    }
    return missing;
}
export function normalizeProviderConfig(config) {
    return {
        ...config,
        provider: normalizeProviderName(config.provider),
        clientId: resolveEnvValue(config.clientId),
        clientSecret: resolveEnvValue(config.clientSecret),
        authorizationEndpoint: resolveEnvValue(config.authorizationEndpoint),
        tokenEndpoint: resolveEnvValue(config.tokenEndpoint),
        refreshEndpoint: config.refreshEndpoint ? resolveEnvValue(config.refreshEndpoint) : undefined,
        revokeEndpoint: config.revokeEndpoint ? resolveEnvValue(config.revokeEndpoint) : undefined,
        userInfoEndpoint: config.userInfoEndpoint
            ? resolveEnvValue(config.userInfoEndpoint)
            : undefined,
        extraAuthParams: config.extraAuthParams
            ? Object.fromEntries(Object.entries(config.extraAuthParams).map(([k, v]) => [k, resolveEnvValue(v)]))
            : undefined,
    };
}
export function normalizeProviderConfigs(configs) {
    if (!configs) {
        return {};
    }
    return Object.fromEntries(Object.entries(configs).map(([key, value]) => {
        const normalized = normalizeProviderConfig(value);
        return [normalizeProviderName(key), normalized];
    }));
}
export function getProviderConfig(configs, provider) {
    const normalized = normalizeProviderName(provider);
    return configs[normalized] ?? null;
}
//# sourceMappingURL=providerConfig.js.map