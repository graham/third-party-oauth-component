import { cronJobs } from "convex/server";
import { api } from "./_generated/api.js";
const crons = cronJobs();
crons.interval("cleanup expired oauth states", { minutes: 5 }, api.public.cleanupExpiredStates);
export default crons;
//# sourceMappingURL=crons.js.map