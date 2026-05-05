import { type ProviderApiTestConfigs } from "./apiTestConfig.js";
import type { OAuthAdminApi, ConnectionInfo } from "./types.js";
interface TokenDetailProps {
    api: OAuthAdminApi;
    connection: ConnectionInfo;
    onBack: () => void;
    apiTestConfigs?: ProviderApiTestConfigs;
}
export declare function TokenDetail({ api, connection, onBack, apiTestConfigs }: TokenDetailProps): import("react/jsx-runtime").JSX.Element;
export {};
//# sourceMappingURL=TokenDetail.d.ts.map