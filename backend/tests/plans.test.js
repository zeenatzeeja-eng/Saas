import { describe, test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-key";
process.env.CLOUDINARY_API_SECRET = "test-secret";
const { default: app } = await import("../src/app.js");
const { syncPlans, toPublicPlan } = await import("../src/services/planService.js");
const { PLAN_DEFAULTS } = await import("../src/config/plans.js");
const models = {
	User: (await import("../src/models/User.js")).User,
	Store: (await import("../src/models/Store.js")).Store,
	Plan: (await import("../src/models/Plan.js")).Plan,
	Category: (await import("../src/models/Category.js")).Category,
	Product: (await import("../src/models/Product.js")).Product,
};
const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

async function seller(email) {
	const agent = request.agent(app);
	await agent.post("/api/auth/register").send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	return { agent, store: store.body.store };
}

describe("plan rules (premium plans step 1)", { skip }, () => {
	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all(Object.values(models).map((M) => M.init()));
	});
	beforeEach(async () => {
		await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
	});
	after(async () => mongoose.disconnect());

	test("syncPlans creates Free, Pro and Business with every rule", async () => {
		const first = await syncPlans();
		assert.deepEqual(first, { added: 3, updated: 0 });
		const plans = await models.Plan.find().sort({ sortOrder: 1 });
		assert.deepEqual(plans.map((p) => p.key), ["free", "pro", "business"]);
		const business = toPublicPlan(plans[2]);
		assert.equal(business.limits.maxProducts, null, "Business has unlimited products");
		assert.equal(business.priceMonthly, 600000);
		assert.equal(business.features.customDomain, true);
		assert.deepEqual(toPublicPlan(plans[0]).features, PLAN_DEFAULTS.free.features);

		const again = await syncPlans();
		assert.deepEqual(again, { added: 0, updated: 0 }, "running twice changes nothing");
	});

	test("syncPlans fills only missing fields and keeps the admin's edits", async () => {
		// An old Free plan from before premium plans: only a name and a product limit,
		// already edited by the admin to 30 products.
		await models.Plan.collection.insertOne({ key: "free", name: "Starter", limits: { maxProducts: 30 } });
		const result = await syncPlans();
		assert.deepEqual(result, { added: 2, updated: 1 });
		const free = await models.Plan.findOne({ key: "free" }).lean();
		assert.equal(free.name, "Starter", "admin's name kept");
		assert.equal(free.limits.maxProducts, 30, "admin's limit kept");
		assert.equal(free.limits.aiCredits, 10, "new limit filled");
		assert.equal(free.features.premiumThemes, false, "new feature switch filled");
		assert.equal(free.trialDays, 0);
	});

	test("the seller's store shows its plan rules and subscription, never Stripe ids", async () => {
		await syncPlans();
		const { agent, store } = await seller("plan1@x.io");
		assert.equal(store.plan.key, "free");
		assert.equal(store.plan.limits.aiCredits, 10);
		assert.equal(store.plan.features.removeBranding, false);
		assert.deepEqual(store.subscription, { status: "active", provider: "none", currentPeriodEnd: null });

		await models.Store.updateOne({ _id: store.id }, { $set: { "subscription.stripeCustomerId": "cus_secret" } });
		const me = await agent.get("/api/stores/me");
		assert.equal(me.status, 200, JSON.stringify(me.body));
		assert.ok(!JSON.stringify(me.body).includes("cus_secret"));
	});

	test("Business has no product limit; Free still stops at its limit", async () => {
		await syncPlans();
		await models.Plan.updateOne({ key: "free" }, { $set: { "limits.maxProducts": 1 } });
		const { agent, store } = await seller("plan2@x.io");
		const cat = await agent.post("/api/categories").send({ name: "Lips" });
		const product = (n) => agent.post("/api/products").send({ name: `Lipstick ${n}`, categoryId: cat.body.category.id, price: 100000, stock: 3 });

		assert.equal((await product(1)).status, 201);
		const blocked = await product(2);
		assert.equal(blocked.status, 403);
		assert.match(blocked.body.error.message, /up to 1 products/);

		const business = await models.Plan.findOne({ key: "business" });
		await models.Store.updateOne({ _id: store.id }, { $set: { planId: business._id } });
		assert.equal((await product(2)).status, 201, "Business is unlimited");
		assert.equal((await product(3)).status, 201);
	});
});
