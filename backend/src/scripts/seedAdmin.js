import bcrypt from "bcryptjs";
import { env, assertEnv } from "../config/env.js";
import { logger } from "../config/logger.js";
import { connectDB, disconnectDB } from "../config/db.js";
import { User } from "../models/User.js";

async function run() {
	assertEnv(["MONGODB_URI", "SUPER_ADMIN_EMAIL", "SUPER_ADMIN_PASSWORD"]);
	if (env.SUPER_ADMIN_PASSWORD.length < 12) {
		throw new Error("SUPER_ADMIN_PASSWORD must be at least 12 characters");
	}
	await connectDB(env.MONGODB_URI);

	const email = env.SUPER_ADMIN_EMAIL.trim().toLowerCase();
	const existing = await User.exists({ role: "super_admin" });
	if (existing) {
		logger.info("Super admin already exists, nothing to do");
	} else {
		const passwordHash = await bcrypt.hash(env.SUPER_ADMIN_PASSWORD, 12);
		await User.create({
			name: "Super Admin",
			email,
			passwordHash,
			role: "super_admin",
		});
		logger.info("Super admin created");
	}
	await disconnectDB();
}

run().catch((err) => {
	logger.error({ err }, "seed:admin failed");
	process.exit(1);
});
