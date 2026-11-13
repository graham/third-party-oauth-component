/// <reference types="vite/client" />
import type { TestConvexRoot } from "convex-test";

import type { ComponentApi } from "./component/_generated/component.js";
import schema from "./component/schema.js";

const modules = import.meta.glob("./component/**/*.ts");

/**
 * Register this component with a `convex-test` instance.
 *
 * ```ts
 * import thirdPartyOAuthTest from "third-party-oauth/test";
 * const t = convexTest(schema, modules);
 * thirdPartyOAuthTest.register(t);
 * ```
 */
// oxlint-disable-next-line typescript/no-explicit-any -- matches convex-test's ComponentRegistration
export function register(t: TestConvexRoot<any>, name = "thirdPartyOAuth"): ComponentApi {
  return t.registerComponent<ComponentApi>(name, schema, modules);
}

export default { register, schema, modules };
