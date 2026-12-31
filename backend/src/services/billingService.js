import { Plan } from "../models/Plan.js";
import { Product } from "../models/Product.js";
import { Store } from "../models/Store.js";
import { AppError } from "../utils/AppError.js";
import { aiCreditsOf, currentPlan } from "./accessService.js";
import { toPublicPlan } from "./planService.js";
import { stripeEnabled } from "./stripe.js";
import { getManualSettings, latestPaymentFor } from "./manualPaymentService.js";

// Everything the seller's Billing page shows: the plan that applies now (an ended
// period already counts as Free), the subscription, what the store uses, and every
// plan to compare. Stripe ids stay on the server.
export async function getBillingOverview(storeId) {
	const store = await Store.findById(storeId).select("planId subscription aiUsage").populate("planId");
	if (!store) throw new AppError(404, "Store not found");
	const plan = await currentPlan(store);
	const [products, plans, manual, latestPayment] = await Promise.all([
		Product.countDocuments({ storeId }),
		Plan.find().sort({ sortOrder: 1, createdAt: 1 }),
		getManualSettings(),
		latestPaymentFor(storeId),
	]);
	const sub = store.subscription ?? {};
	return {
		plan: toPublicPlan(plan),
		subscription: {
			status: sub.status ?? "active",
			provider: sub.provider ?? "none",
			currentPeriodEnd: sub.currentPeriodEnd ?? null,
			trialUsed: Boolean(sub.trialUsed),
			// Has a Stripe customer, so "Manage subscription" (Stripe's portal) can open.
			canManage: Boolean(sub.stripeCustomerId),
		},
		// Upgrade buttons work only when Stripe is configured on the server.
		payments: { card: stripeEnabled(), manual: manual.enabled },
		// Where to send money, and the store's newest receipt (waiting or decided).
		manual: { instructions: manual.enabled ? manual.instructions : "", latest: latestPayment },
		usage: { products, aiCredits: aiCreditsOf(store, plan).used },
		plans: plans.map(toPublicPlan),
	};
}
