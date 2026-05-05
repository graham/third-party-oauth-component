import type { OAuthAdminApi } from "./types.js";
interface ProviderFormProps {
    api: OAuthAdminApi & {
        registerProvider: NonNullable<OAuthAdminApi["registerProvider"]>;
    };
    onDone: () => void;
    siteUrl?: string;
    usePerProviderCallbacks?: boolean;
}
export declare function ProviderForm({ api, onDone, siteUrl, usePerProviderCallbacks }: ProviderFormProps): import("react/jsx-runtime").JSX.Element;
export {};
//# sourceMappingURL=ProviderForm.d.ts.map