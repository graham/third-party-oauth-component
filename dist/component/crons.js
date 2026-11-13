import { cronJobs } from "convex/server";
import { internal } from "./_generated/api.js";
const crons = cronJobs();
crons.interval("cleanup expired oauth states", { minutes: 5 }, internal.states.cleanupExpired, {});
export default crons;
//# sourceMappingURL=crons.js.map