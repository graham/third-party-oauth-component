import React from "react";
import type { ProviderApiTestConfigs } from "./apiTestConfig.js";
import type { OAuthAdminApi } from "./types.js";
interface OAuthAdminPanelProps {
    api: OAuthAdminApi;
    className?: string;
    siteUrl?: string;
    usePerProviderCallbacks?: boolean;
    apiTestConfigs?: ProviderApiTestConfigs;
}
export declare function OAuthAdminPanel({ api, className, siteUrl, usePerProviderCallbacks, apiTestConfigs, }: OAuthAdminPanelProps): React.JSX.Element;
export {};
//# sourceMappingURL=OAuthAdminPanel.d.ts.map