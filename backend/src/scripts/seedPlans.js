import { env, assertEnv } from "../config/env.js";
import { logger } from "../config/logger.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { Plan } from "../models/Plan.js";

async function run() {
	assertEnv(["MONGODB_URI"]);
	await connectDB(env.MONGODB_URI);

	// Safe to run many times: it updates the Free plan instead of adding a second one.
	await Plan.updateOne(
		{ key: "free" },
		{ $set: { name: "Free", limits: { maxProducts: 20 } } },
		{ upsert: true },
	);
	await Plan.updateOne(
		{ key: "pro" },
		{ $setOnInsert: { name: "Pro", limits: { maxProducts: 500 } } },
		{ upsert: true },
	);
	logger.info("Free and Pro plans are ready");
	await disconnectDB();
}

run().catch((err) => {
	logger.error({ err }, "seed:plans failed");
	process.exit(1);
});
