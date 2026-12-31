import { env, assertEnv } from "./config/env.js";
import { logger } from "./config/logger.js";
import { connectDB } from "./config/db.js";
import { emailMode } from "./services/emailService.js";
import { backfillVariantKeys } from "./services/productFilterService.js";
import { migrateHomeLayouts } from "./services/homeService.js";
import { syncPlans } from "./services/planService.js";
import { User } from "./models/User.js";
import { Store } from "./models/Store.js";
import { Plan } from "./models/Plan.js";
import { Order } from "./models/Order.js";
import { Coupon } from "./models/Coupon.js";
import { BlogPost } from "./models/BlogPost.js";
import { CheckoutAttempt } from "./models/CheckoutAttempt.js";
import { PaymentRequest } from "./models/PaymentRequest.js";
import { PlatformSetting } from "./models/PlatformSetting.js";

// Everything the API needs before it answers requests. Used by server.js
// (npm run dev / npm start) and by api/index.js (Vercel), where it runs once
// per cold start and is reused while the function stays warm.
let ready = null;

async function run() {
	assertEnv();
	await connectDB(env.MONGODB_URI);
	await Promise.all(
		[User, Store, Plan, Order, Coupon, BlogPost, CheckoutAttempt, PaymentRequest, PlatformSetting].map((M) => M.init()),
	);
	logger.info({ email: emailMode() }, "email delivery mode");
	// Free, Pro and Business always exist with every rule field (admin edits are kept).
	const plans = await syncPlans();
	if (plans.added || plans.updated) logger.info(plans, "plans synced");
	// Products saved before filters existed get their variant filter tags.
	const tagged = await backfillVariantKeys();
	if (tagged) logger.info({ products: tagged }, "variant filter tags added");
	// Stores saved with the old home sections get the new layout (same look).
	await migrateHomeLayouts();
}

export function prepare() {
	if (!ready) {
		ready = run().catch((err) => {
			ready = null; // agli request dobara koshish karegi
			throw err;
		});
	}
	return ready;
}
