import { defineApp } from "convex/server";

import thirdPartyOAuth from "../../src/component/convex.config";

const app = defineApp();
app.use(thirdPartyOAuth);

export default app;
