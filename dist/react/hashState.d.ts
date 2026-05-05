export type OAuthAdminTab = "providers" | "connections" | "health";
export type ProvidersView = "list" | "form" | "detail";
export interface OAuthAdminHashState {
    tab: OAuthAdminTab;
    view?: ProvidersView;
    provider?: string;
    filterProvider?: string;
    connectionUserId?: string;
    connectionProvider?: string;
}
export declare function parseHashState(hash: string): OAuthAdminHashState;
export declare function buildHashState(state: OAuthAdminHashState): string;
//# sourceMappingURL=hashState.d.ts.map