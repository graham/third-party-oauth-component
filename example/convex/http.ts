import { httpRouter } from "convex/server";

import { auth } from "./auth";
import { oauthClient } from "./oauthSetup";

const http = httpRouter();

auth.addHttpRoutes(http);
oauthClient.registerRoutes(http);

export default http;
