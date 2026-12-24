import app from "./app.js";
import { env, assertEnv } from "./config/env.js";
import { logger } from "./config/logger.js";
import { emailMode } from "./services/emailService.js";
import { backfillVariantKeys } from "./services/productFilterService.js";
import { migrateHomeLayouts } from "./services/homeService.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { User } from "./models/User.js";
import { Store } from "./models/Store.js";
import { Plan } from "./models/Plan.js";
import { Order } from "./models/Order.js";
import { Coupon } from "./models/Coupon.js";
import { BlogPost } from "./models/BlogPost.js";
import { CheckoutAttempt } from "./models/CheckoutAttempt.js";
async function start() {
	assertEnv();
	await connectDB(env.MONGODB_URI);
	await Promise.all(
		[User, Store, Plan, Order, Coupon, BlogPost, CheckoutAttempt].map((M) => M.init()),
	);
	logger.info({ email: emailMode() }, "email delivery mode");
	// Products saved before filters existed get their variant filter tags.
	const tagged = await backfillVariantKeys();
	if (tagged) logger.info({ products: tagged }, "variant filter tags added");
	// Stores saved with the old home sections get the new layout (same look).
	await migrateHomeLayouts();
	const server = app.listen(env.PORT, () => {
		logger.info(`API running on http://localhost:${env.PORT}`);
	});

	const shutdown = (signal) => {
		logger.info(`${signal} received, shutting down`);
		server.close(async () => {
			await disconnectDB();
			process.exit(0);
		});
	};
	process.on("SIGINT", () => shutdown("SIGINT"));
	process.on("SIGTERM", () => shutdown("SIGTERM"));
}

process.on("unhandledRejection", (reason) => {
	logger.error({ err: reason }, "unhandled promise rejection");
});

start().catch((err) => {
	logger.error({ err }, "failed to start server");
	process.exit(1);
});
