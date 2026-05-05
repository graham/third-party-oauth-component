export interface ApiTestField {
    key: string;
    label: string;
    type: "input" | "textarea";
    placeholder?: string;
    defaultValue?: string;
    required?: boolean;
}
export interface ApiTestConfig {
    id: string;
    name: string;
    description: string;
    method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
    url: string;
    fields?: ApiTestField[];
    bodyTemplate?: string;
    bodyTransform?: string;
    extraHeaders?: Record<string, string>;
    requiredScopes?: string[];
}
export type ApiTestConfigInput = string | (Omit<ApiTestConfig, "id" | "method" | "name" | "description"> & {
    id?: string;
    method?: ApiTestConfig["method"];
    name?: string;
    description?: string;
});
export type ProviderApiTestConfigMap = Record<string, ApiTestConfigInput>;
export type ProviderApiTestConfigs = Record<string, ApiTestConfig[] | ProviderApiTestConfigMap>;
export declare function normalizeApiTests(tests: ApiTestConfig[] | ProviderApiTestConfigMap | undefined): ApiTestConfig[];
export declare const GOOGLE_API_TESTS: ApiTestConfig[];
export declare const GITHUB_API_TESTS: ApiTestConfig[];
export declare const FATHOM_API_TESTS: ApiTestConfig[];
export declare function getProviderApiTests(configs: ProviderApiTestConfigs | undefined, provider: string): ApiTestConfig[];
//# sourceMappingURL=apiTestConfig.d.ts.map