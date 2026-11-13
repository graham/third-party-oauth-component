/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as auth from "../auth.js";
import type * as http from "../http.js";
import type * as oauth_actions from "../oauth/actions.js";
import type * as oauth_mutations from "../oauth/mutations.js";
import type * as oauth_publicActions from "../oauth/publicActions.js";
import type * as oauth_queries from "../oauth/queries.js";
import type * as oauthAdmin from "../oauthAdmin.js";
import type * as oauthSetup from "../oauthSetup.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  auth: typeof auth;
  http: typeof http;
  "oauth/actions": typeof oauth_actions;
  "oauth/mutations": typeof oauth_mutations;
  "oauth/publicActions": typeof oauth_publicActions;
  "oauth/queries": typeof oauth_queries;
  oauthAdmin: typeof oauthAdmin;
  oauthSetup: typeof oauthSetup;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  thirdPartyOAuth: import("../../../src/component/_generated/component.js").ComponentApi<"thirdPartyOAuth">;
};
