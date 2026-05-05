import { GOOGLE_API_TESTS } from "../../../src/react/apiTestConfig";
import { OAuthAdminPanel } from "../../../src/react/index";
import { api } from "../../convex/_generated/api";

export default function Admin() {
  return <OAuthAdminPanel api={api.oauthAdmin} apiTestConfigs={{ google: GOOGLE_API_TESTS }} />;
}
