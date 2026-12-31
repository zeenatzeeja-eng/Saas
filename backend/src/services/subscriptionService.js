import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { Plan } from "../models/Plan.js";
import { Store } from "../models/Store.js";
import { AppError } from "../utils/AppError.js";
import { getStripe, stripeEnabled } from "./stripe.js";

// Plan payments by card: Stripe subscriptions (docs/premium-plans.md, step 4).
// Rule: a store's plan only changes from what Stripe itself reports (a signed webhook,
// or a subscription we fetched from Stripe), never because the browser says "I paid".

const dashboardUrl = (path) => `${env.CLIENT_URL.replace(/\/+$/, "")}${path}`;

// Stripe status -> our status, for subscriptions that keep the plan.
const LIVE = { trialing: "trialing", active: "active", past_due: "past_due", unpaid: "past_due" };
// Subscriptions that are over: the store goes back to Free (data kept).
const ENDED = new Set(["canceled", "incomplete_expired", "paused"]);

function stripeOrThrow() {
	if (!stripeEnabled()) throw new AppError(503, "Card payments for plans are not set up yet");
	return getStripe();
}

const isPlanMeta = (meta) => meta?.kind === "plan" && Boolean(meta.storeId);

// Each paid plan has one Stripe product; prices are sent with each request (PKR, monthly).
async function stripeProductFor(stripe, plan) {
	if (plan.stripeProductId) return plan.stripeProductId;
	const product = await stripe.products.create({ name: `${plan.name} plan`, metadata: { planKey: plan.key } });
	await Plan.updateOne({ _id: plan._id, stripeProductId: null }, { $set: { stripeProductId: product.id } });
	return (await Plan.findById(plan._id)).stripeProductId;
}

const monthlyPrice = (product, plan) => ({
	currency: "pkr",
	product,
	unit_amount: plan.priceMonthly, // paisa
	recurring: { interval: "month" },
});

// The end of the period Stripe has charged for (or the end of the trial).
function periodEndOf(subscription) {
	const seconds =
		subscription.status === "trialing" && subscription.trial_end
			? subscription.trial_end
			: subscription.items?.data?.[0]?.current_period_end;
	return seconds ? new Date(seconds * 1000) : null;
}

// Copy what Stripe says about a subscription onto the store. Safe to run many times
// and in any order: it always writes Stripe's current state.
export async function applySubscription(subscription) {
	const meta = subscription.metadata ?? {};
	if (!isPlanMeta(meta)) return null;
	const store = await Store.findById(meta.storeId);
	if (!store) return null;
	const current = store.subscription?.stripeSubscriptionId;
	const live = Boolean(LIVE[subscription.status]);

	// An old subscription ending must not undo the store's newer one.
	if (current && current !== subscription.id && !live) return store;

	if (live) {
		const plan = await Plan.findOne({ key: meta.planKey });
		if (!plan) return store;
		store.planId = plan._id;
		store.subscription.status = LIVE[subscription.status];
		store.subscription.provider = "stripe";
		store.subscription.stripeSubscriptionId = subscription.id;
		store.subscription.currentPeriodEnd = periodEndOf(subscription);
		if (subscription.trial_end) store.subscription.trialUsed = true;
	} else if (ENDED.has(subscription.status)) {
		const free = await Plan.findOne({ key: "free" });
		if (free) store.planId = free._id;
		store.subscription.status = "expired";
		store.subscription.provider = "none";
		store.subscription.stripeSubscriptionId = null;
		store.subscription.currentPeriodEnd = null;
	} else {
		return store; // "incomplete": first payment not finished yet, nothing changes
	}
	await store.save();
	logger.info({ storeId: String(store._id), status: subscription.status, plan: meta.planKey }, "plan subscription updated");
	return store;
}

export const hasLiveStripe = (sub) =>
	sub?.provider === "stripe" && Boolean(sub.stripeSubscriptionId) && ["active", "trialing", "past_due"].includes(sub.status);

// Upgrade button. No card subscription yet -> a Stripe Checkout link (with the free
// trial the first time). Already subscribed by card -> the plan is changed in place.
export async function choosePlan(storeId, user, planKey) {
	const stripe = stripeOrThrow();
	const plan = await Plan.findOne({ key: planKey });
	if (!plan || plan.priceMonthly <= 0) throw new AppError(400, "Choose a paid plan");
	const store = await Store.findById(storeId);
	if (!store) throw new AppError(404, "Store not found");
	const product = await stripeProductFor(stripe, plan);
	const meta = { kind: "plan", storeId: String(store._id), planKey: plan.key };

	if (hasLiveStripe(store.subscription)) {
		const existing = await stripe.subscriptions.retrieve(store.subscription.stripeSubscriptionId);
		const item = existing.items?.data?.[0];
		if (!item) throw new AppError(409, "Your subscription could not be changed. Use Manage subscription.");
		const updated = await stripe.subscriptions.update(existing.id, {
			items: [{ id: item.id, price_data: monthlyPrice(product, plan) }],
			metadata: meta,
			proration_behavior: "create_prorations",
		});
		await applySubscription(updated);
		return { changed: true };
	}

	let customer = store.subscription?.stripeCustomerId;
	if (!customer) {
		const created = await stripe.customers.create({ email: user.email, name: store.name, metadata: { storeId: String(store._id) } });
		customer = created.id;
		await Store.updateOne({ _id: store._id }, { $set: { "subscription.stripeCustomerId": customer } });
	}
	const trialDays = !store.subscription?.trialUsed && plan.trialDays > 0 ? plan.trialDays : null;
	const session = await stripe.checkout.sessions.create({
		mode: "subscription",
		customer,
		client_reference_id: String(store._id),
		line_items: [{ quantity: 1, price_data: monthlyPrice(product, plan) }],
		subscription_data: { metadata: meta, ...(trialDays ? { trial_period_days: trialDays } : {}) },
		metadata: meta,
		success_url: dashboardUrl("/dashboard/billing?checkout=success&session_id={CHECKOUT_SESSION_ID}"),
		cancel_url: dashboardUrl("/dashboard/billing?checkout=cancelled"),
	});
	return { url: session.url };
}

// Back from Stripe Checkout: ask Stripe what happened (works without webhooks locally).
export async function syncCheckout(storeId, sessionId) {
	const stripe = stripeOrThrow();
	const session = await stripe.checkout.sessions.retrieve(sessionId);
	if (!session || !isPlanMeta(session.metadata) || session.metadata.storeId !== String(storeId)) {
		throw new AppError(404, "Checkout not found");
	}
	if (session.subscription) {
		const id = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
		await applySubscription(await stripe.subscriptions.retrieve(id));
	}
}

// Stripe's own page to cancel, or change the card. Needs the customer portal switched on
// once in the Stripe dashboard (Settings > Billing > Customer portal).
export async function openPortal(storeId) {
	const stripe = stripeOrThrow();
	const store = await Store.findById(storeId).select("subscription");
	const customer = store?.subscription?.stripeCustomerId;
	if (!customer) throw new AppError(400, "You don't have a card subscription yet");
	try {
		const session = await stripe.billingPortal.sessions.create({ customer, return_url: dashboardUrl("/dashboard/billing") });
		return session.url;
	} catch (err) {
		logger.error({ err }, "stripe billing portal failed");
		throw new AppError(503, "Managing your subscription is not available right now. Please try again later.");
	}
}

// Webhook events about plans (the order webhook handles everything else).
export function isPlanEvent(event) {
	if (event.type?.startsWith("customer.subscription.")) return true;
	return event.type?.startsWith("checkout.session.") && isPlanMeta(event.data?.object?.metadata);
}

export async function handlePlanEvent(event) {
	const stripe = getStripe();
	const object = event.data?.object;
	if (!stripe || !object) return;
	if (event.type.startsWith("customer.subscription.")) {
		// Fetch the latest state instead of trusting the order events arrive in.
		const fresh = await stripe.subscriptions.retrieve(object.id).catch(() => object);
		await applySubscription(fresh);
	} else if (event.type === "checkout.session.completed" && object.subscription) {
		const id = typeof object.subscription === "string" ? object.subscription : object.subscription.id;
		await applySubscription(await stripe.subscriptions.retrieve(id));
	}
}
