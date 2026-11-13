import React from "react";
import type { OAuthAdminApi } from "./types.js";
interface ProviderDetailProps {
    api: OAuthAdminApi;
    providerName: string;
    onBack: () => void;
    siteUrl?: string;
    usePerProviderCallbacks?: boolean;
}
export declare function ProviderDetail({ api, providerName, onBack, siteUrl, usePerProviderCallbacks, }: ProviderDetailProps): React.JSX.Element;
export {};
//# sourceMappingURL=ProviderDetail.d.ts.map