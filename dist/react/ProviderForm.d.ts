import React from "react";
import type { OAuthAdminApi } from "./types.js";
interface ProviderFormProps {
    api: OAuthAdminApi & {
        registerProvider: NonNullable<OAuthAdminApi["registerProvider"]>;
    };
    onDone: () => void;
    siteUrl?: string;
    usePerProviderCallbacks?: boolean;
}
export declare function ProviderForm({ api, onDone, siteUrl, usePerProviderCallbacks }: ProviderFormProps): React.JSX.Element;
export {};
//# sourceMappingURL=ProviderForm.d.ts.map