import { env, assertEnv } from "../config/env.js";
import { logger } from "../config/logger.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { syncPlans } from "../services/planService.js";

// Creates Free, Pro and Business if missing and fills new rule fields.
// Safe to run many times: plans the admin already edited are kept as they are.
// (The server also does this at startup.)
async function run() {
	assertEnv(["MONGODB_URI"]);
	await connectDB(env.MONGODB_URI);
	const result = await syncPlans();
	logger.info(result, "Free, Pro and Business plans are ready");
	await disconnectDB();
}

run().catch((err) => {
	logger.error({ err }, "seed:plans failed");
	process.exit(1);
});
