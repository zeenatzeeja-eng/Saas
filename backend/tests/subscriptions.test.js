import { describe, test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-key";
process.env.CLOUDINARY_API_SECRET = "test-secret";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
process.env.CLIENT_URL = "http://dash.test";
const { default: app } = await import("../src/app.js");
const { syncPlans } = await import("../src/services/planService.js");
const { setStripeClient } = await import("../src/services/stripe.js");
const models = {
	User: (await import("../src/models/User.js")).User,
	Store: (await import("../src/models/Store.js")).Store,
	Plan: (await import("../src/models/Plan.js")).Plan,
};
const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";
const nowSec = () => Math.floor(Date.now() / 1000);
const DAY_SEC = 24 * 60 * 60;

// Fake Stripe: remembers what we asked for; tests decide what each subscription reports.
function fakeStripe() {
	const fake = {
		calls: { customers: [], sessions: [], updates: [], products: [] },
		sessionsById: new Map(),
		subs: new Map(),
		products: { create: async (p) => (fake.calls.products.push(p), { id: `prod_${p.metadata.planKey}` }) },
		customers: { create: async (p) => (fake.calls.customers.push(p), { id: "cus_1" }) },
		checkout: {
			sessions: {
				create: async (params) => {
					const id = `cs_plan_${fake.calls.sessions.length + 1}`;
					fake.calls.sessions.push(params);
					const s = { id, url: `https://checkout.stripe.test/${id}`, metadata: params.metadata, subscription: null };
					fake.sessionsById.set(id, s);
					return s;
				},
				retrieve: async (id) => fake.sessionsById.get(id),
			},
		},
		subscriptions: {
			retrieve: async (id) => fake.subs.get(id),
			update: async (id, params) => {
				fake.calls.updates.push({ id, params });
				const sub = fake.subs.get(id);
				sub.metadata = params.metadata;
				sub.items.data[0].price = { unit_amount: params.items[0].price_data.unit_amount };
				return sub;
			},
		},
		billingPortal: { sessions: { create: async (p) => ({ url: `https://billing.stripe.test/${p.customer}` }) } },
		webhooks: {
			constructEvent: (body, sig) => {
				if (sig !== "good") throw new Error("bad signature");
				return JSON.parse(body.toString());
			},
		},
	};
	return fake;
}

// A Stripe subscription as the webhook / retrieve returns it.
function makeSub(fake, { id, storeId, planKey, status, trialDays = 0 }) {
	const sub = {
		id,
		status,
		metadata: { kind: "plan", storeId, planKey },
		trial_end: trialDays ? nowSec() + trialDays * DAY_SEC : null,
		items: { data: [{ id: `si_${id}`, current_period_end: nowSec() + 30 * DAY_SEC }] },
	};
	fake.subs.set(id, sub);
	return sub;
}

const sendHook = (event, sig = "good") =>
	request(app).post("/api/webhooks/stripe").set("stripe-signature", sig).set("Content-Type", "application/json").send(JSON.stringify(event));

async function seller(email) {
	const agent = request.agent(app);
	await agent.post("/api/auth/register").send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	return { agent, storeId: store.body.store.id };
}

describe("plan payments by card (premium plans step 4a)", { skip }, () => {
	let stripe;
	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all(Object.values(models).map((M) => M.init()));
	});
	beforeEach(async () => {
		await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
		await syncPlans();
		stripe = fakeStripe();
		setStripeClient(stripe);
	});
	after(async () => {
		setStripeClient(null);
		await mongoose.disconnect();
	});

	test("Upgrade opens Stripe Checkout with the 14-day trial; nothing changes until Stripe confirms", async () => {
		const { agent, storeId } = await seller("sub1@x.io");
		const res = await agent.post("/api/billing/checkout").send({ plan: "pro" });
		assert.equal(res.status, 200, JSON.stringify(res.body));
		assert.match(res.body.url, /checkout\.stripe\.test/);

		const params = stripe.calls.sessions[0];
		assert.equal(params.mode, "subscription");
		assert.deepEqual(params.line_items[0].price_data, { currency: "pkr", product: "prod_pro", unit_amount: 250000, recurring: { interval: "month" } });
		assert.equal(params.subscription_data.trial_period_days, 14);
		assert.deepEqual(params.metadata, { kind: "plan", storeId, planKey: "pro" });
		assert.match(params.success_url, /^http:\/\/dash\.test\/dashboard\/billing\?checkout=success&session_id=\{CHECKOUT_SESSION_ID\}$/);
		assert.equal(stripe.calls.customers[0].email, "sub1@x.io");

		const billing = (await agent.get("/api/billing")).body.billing;
		assert.equal(billing.plan.key, "free", "not paid yet");
		assert.equal(billing.subscription.canManage, true);
		assert.equal((await agent.post("/api/billing/checkout").send({ plan: "free" })).status, 400, "Free can't be bought");
	});

	test("the signed webhook turns the plan on (trial), and a cancelled subscription goes back to Free", async () => {
		const { agent, storeId } = await seller("sub2@x.io");
		const sub = makeSub(stripe, { id: "sub_A", storeId, planKey: "pro", status: "trialing", trialDays: 14 });
		const event = { type: "customer.subscription.created", data: { object: sub } };
		assert.equal((await sendHook(event, "bad")).status, 400);
		assert.equal((await sendHook(event)).status, 200);

		let billing = (await agent.get("/api/billing")).body.billing;
		assert.equal(billing.plan.key, "pro");
		assert.equal(billing.subscription.status, "trialing");
		assert.equal(new Date(billing.subscription.currentPeriodEnd).getTime(), sub.trial_end * 1000, "period end = trial end");

		sub.status = "canceled";
		await sendHook({ type: "customer.subscription.deleted", data: { object: sub } });
		billing = (await agent.get("/api/billing")).body.billing;
		assert.equal(billing.plan.key, "free");
		assert.equal(billing.subscription.status, "expired");

		// Trial was used: the next checkout has no trial.
		await agent.post("/api/billing/checkout").send({ plan: "pro" });
		assert.equal(stripe.calls.sessions.at(-1).subscription_data.trial_period_days, undefined);
	});

	test("an existing card subscription is switched in place (Pro -> Business)", async () => {
		const { agent, storeId } = await seller("sub3@x.io");
		const sub = makeSub(stripe, { id: "sub_B", storeId, planKey: "pro", status: "active" });
		await sendHook({ type: "customer.subscription.created", data: { object: sub } });

		const res = await agent.post("/api/billing/checkout").send({ plan: "business" });
		assert.equal(res.status, 200, JSON.stringify(res.body));
		assert.equal(res.body.changed, true);
		assert.equal(res.body.billing.plan.key, "business");
		const update = stripe.calls.updates[0];
		assert.equal(update.params.items[0].id, "si_sub_B");
		assert.equal(update.params.items[0].price_data.unit_amount, 600000);
		assert.equal(stripe.calls.sessions.length, 0, "no new checkout");
	});

	test("an old subscription ending does not undo the store's newer one", async () => {
		const { agent, storeId } = await seller("sub4@x.io");
		const oldSub = makeSub(stripe, { id: "sub_old", storeId, planKey: "pro", status: "active" });
		await sendHook({ type: "customer.subscription.created", data: { object: oldSub } });
		const newSub = makeSub(stripe, { id: "sub_new", storeId, planKey: "business", status: "active" });
		await sendHook({ type: "customer.subscription.created", data: { object: newSub } });
		oldSub.status = "canceled";
		await sendHook({ type: "customer.subscription.deleted", data: { object: oldSub } });
		const billing = (await agent.get("/api/billing")).body.billing;
		assert.equal(billing.plan.key, "business");
		assert.equal(billing.subscription.status, "active");
	});

	test("back from Checkout: sync asks Stripe, and only for the store's own session", async () => {
		const { agent, storeId } = await seller("sub5@x.io");
		const { body } = await agent.post("/api/billing/checkout").send({ plan: "pro" });
		const sessionId = body.url.split("/").at(-1);
		makeSub(stripe, { id: "sub_C", storeId, planKey: "pro", status: "active" });
		stripe.sessionsById.get(sessionId).subscription = "sub_C";

		const other = await seller("sub6@x.io");
		assert.equal((await other.agent.post("/api/billing/checkout/sync").send({ sessionId })).status, 404);

		const synced = await agent.post("/api/billing/checkout/sync").send({ sessionId });
		assert.equal(synced.status, 200, JSON.stringify(synced.body));
		assert.equal(synced.body.billing.plan.key, "pro");
		assert.equal(synced.body.billing.subscription.provider, "stripe");
	});

	test("Manage subscription opens Stripe's portal only for stores with a card customer", async () => {
		const { agent } = await seller("sub7@x.io");
		assert.equal((await agent.post("/api/billing/portal")).status, 400);
		await agent.post("/api/billing/checkout").send({ plan: "pro" });
		const res = await agent.post("/api/billing/portal");
		assert.equal(res.body.url, "https://billing.stripe.test/cus_1");
	});
});
