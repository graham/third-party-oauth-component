import React from "react";
import type { ProviderApiTestConfigs } from "./apiTestConfig.js";
import type { OAuthAdminApi, ConnectionInfo } from "./types.js";
interface ConnectionsTabProps {
    api: OAuthAdminApi;
    apiTestConfigs?: ProviderApiTestConfigs;
    selectedConnection?: {
        userId: string;
        provider: string;
    };
    filterProvider?: string;
    onSelectConnection: (connection: ConnectionInfo) => void;
    onBackToList: () => void;
    onFilterProviderChange: (provider: string) => void;
}
export declare function ConnectionsTab({ api, apiTestConfigs, selectedConnection, filterProvider, onSelectConnection, onBackToList, onFilterProviderChange, }: ConnectionsTabProps): React.JSX.Element;
export {};
//# sourceMappingURL=ConnectionsTab.d.ts.map