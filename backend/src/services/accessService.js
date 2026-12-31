import { Plan } from "../models/Plan.js";
import { Store } from "../models/Store.js";
import { AppError } from "../utils/AppError.js";
import { PLAN_DEFAULTS } from "../config/plans.js";

// The gatekeeper (docs/premium-plans.md, step 2): the ONE place that decides which
// plan a store really has right now and what that plan allows. The dashboard only
// shows locks; the real lock is here, on the server.

// Stripe renews a few days around the period end and tells us by webhook, so a Stripe
// store gets a short grace period. Manual (bank transfer) and trial periods end exactly.
const GRACE_DAYS = { stripe: 3, manual: 0, none: 0 };
const DAY_MS = 24 * 60 * 60 * 1000;

const PLAN_LABEL = { free: "Free", pro: "Pro", business: "Business" };

// Has this store's paid or trial period run out?
export function periodEnded(subscription, now = new Date()) {
	const end = subscription?.currentPeriodEnd;
	if (!end) return false; // no end date = no expiry (Free, or a plan set by the admin)
	const grace = (GRACE_DAYS[subscription.provider] ?? 0) * DAY_MS;
	return new Date(end).getTime() + grace <= now.getTime();
}

const freePlan = () => Plan.findOne({ key: "free" });

// The plan that applies right now. A paid plan whose period ended falls back to Free:
// the store is moved to Free once (status "expired"), so admin lists and counts agree.
// Nothing else changes: products, orders and settings all stay.
export async function currentPlan(store, now = new Date()) {
	let plan = store.planId?.key ? store.planId : await Plan.findById(store.planId);
	if (plan && plan.key !== "free" && periodEnded(store.subscription, now)) {
		const free = await freePlan();
		if (free) {
			// Only if nobody changed the plan meanwhile (e.g. a renewal webhook).
			await Store.updateOne(
				{ _id: store._id, planId: plan._id },
				{ $set: { planId: free._id, "subscription.status": "expired" } },
			);
			if (store.subscription) store.subscription.status = "expired";
			plan = free;
		}
	}
	return plan ?? (await freePlan());
}

// Is this feature switched on in the plan?
export const canUse = (plan, feature) => Boolean(plan?.features?.[feature]);

// A limit of the plan: a number, or null = unlimited. Missing data falls back to Free's.
export function limitOf(plan, key) {
	const value = plan?.limits?.[key];
	return value === undefined ? PLAN_DEFAULTS.free.limits[key] : value;
}

// The cheapest plan that unlocks a feature, or allows more than `current` of a limit.
async function upgradeTarget(test) {
	const plans = await Plan.find().sort({ sortOrder: 1 });
	return plans.find(test) ?? null;
}

function planRequired(message, code, target) {
	const err = new AppError(403, message);
	err.code = code;
	err.requiredPlan = target?.key ?? null;
	return err;
}

// Throws "This feature needs the Pro plan" when the store's plan doesn't include it.
export async function assertFeature(storeId, feature) {
	const store = await Store.findById(storeId).select("planId subscription").populate("planId");
	if (!store) throw new AppError(404, "Store not found");
	const plan = await currentPlan(store);
	if (canUse(plan, feature)) return plan;
	const target = await upgradeTarget((p) => canUse(p, feature));
	const name = target?.name ?? PLAN_LABEL.pro;
	throw planRequired(`This feature needs the ${name} plan. Upgrade to use it.`, "PLAN_REQUIRED", target);
}

// Throws when using one more of `key` (e.g. adding a product) would pass the plan's limit.
// `used` = how many the store already has.
export async function assertWithinLimit(storeId, key, used, message) {
	const store = await Store.findById(storeId).select("planId subscription").populate("planId");
	if (!store) throw new AppError(404, "Store not found");
	const plan = await currentPlan(store);
	const max = limitOf(plan, key);
	if (max === null || used < max) return plan;
	const target = await upgradeTarget((p) => {
		const other = limitOf(p, key);
		return other === null || other > max;
	});
	throw planRequired(message(max), "PLAN_LIMIT", target);
}
