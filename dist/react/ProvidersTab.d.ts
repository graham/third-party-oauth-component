import React from "react";
import type { ProvidersView } from "./hashState.js";
import type { OAuthAdminApi } from "./types.js";
interface ProvidersTabProps {
    api: OAuthAdminApi;
    siteUrl?: string;
    usePerProviderCallbacks?: boolean;
    view: ProvidersView;
    selectedProvider?: string;
    onShowList: () => void;
    onSelectProvider: (provider: string) => void;
}
export declare function ProvidersTab({ api, siteUrl, usePerProviderCallbacks, view, selectedProvider, onShowList, onSelectProvider, }: ProvidersTabProps): React.JSX.Element;
export {};
//# sourceMappingURL=ProvidersTab.d.ts.map