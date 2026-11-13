/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */
import type * as crons from "../crons.js";
import type * as errors from "../errors.js";
import type * as pkce from "../pkce.js";
import type * as public_ from "../public.js";
import type * as refreshLock from "../refreshLock.js";
import type * as states from "../states.js";
import type * as tokens from "../tokens.js";
import type { ApiFromModules, FilterApi, FunctionReference } from "convex/server";
declare const fullApi: ApiFromModules<{
    crons: typeof crons;
    errors: typeof errors;
    pkce: typeof pkce;
    public: typeof public_;
    refreshLock: typeof refreshLock;
    states: typeof states;
    tokens: typeof tokens;
}>;
/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<typeof fullApi, FunctionReference<any, "public">>;
/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<typeof fullApi, FunctionReference<any, "internal">>;
export declare const components: {};
export {};
//# sourceMappingURL=api.d.ts.map