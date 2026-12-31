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
const { syncPlans } = await import("../src/services/planService.js");
const models = {
	User: (await import("../src/models/User.js")).User,
	Store: (await import("../src/models/Store.js")).Store,
	Plan: (await import("../src/models/Plan.js")).Plan,
	Category: (await import("../src/models/Category.js")).Category,
	Product: (await import("../src/models/Product.js")).Product,
	// Cleared too, so a bank-transfer setting left by another test file never leaks in.
	PlatformSetting: (await import("../src/models/PlatformSetting.js")).PlatformSetting,
};
const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

async function seller(email) {
	const agent = request.agent(app);
	await agent.post("/api/auth/register").send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	return { agent, storeId: store.body.store.id };
}

describe("billing overview (premium plans step 3)", { skip }, () => {
	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all(Object.values(models).map((M) => M.init()));
	});
	beforeEach(async () => {
		await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
		await syncPlans();
	});
	after(async () => mongoose.disconnect());

	test("shows the current plan, product usage and all plans to compare", async () => {
		const { agent } = await seller("bill1@x.io");
		const cat = await agent.post("/api/categories").send({ name: "Lips" });
		await agent.post("/api/products").send({ name: "Lipstick", categoryId: cat.body.category.id, price: 100000, stock: 2 });

		const res = await agent.get("/api/billing");
		assert.equal(res.status, 200, JSON.stringify(res.body));
		const { billing } = res.body;
		assert.equal(billing.plan.key, "free");
		assert.deepEqual(billing.usage, { products: 1, aiCredits: 0 });
		assert.deepEqual(billing.plans.map((p) => p.key), ["free", "pro", "business"]);
		assert.equal(billing.plans[1].priceMonthly, 250000);
		assert.deepEqual(billing.subscription, { status: "active", provider: "none", currentPeriodEnd: null, trialUsed: false, canManage: false });
		assert.deepEqual(billing.payments, { card: false, manual: false }, "no Stripe key and no bank details under tests");
	});

	test("an ended paid period already shows as Free; Stripe ids never leave the server", async () => {
		const { agent, storeId } = await seller("bill2@x.io");
		const pro = await models.Plan.findOne({ key: "pro" });
		await models.Store.updateOne(
			{ _id: storeId },
			{ $set: { planId: pro._id, "subscription.provider": "stripe", "subscription.stripeCustomerId": "cus_hidden", "subscription.currentPeriodEnd": new Date(Date.now() - 10 * 24 * 60 * 60 * 1000) } },
		);
		const res = await agent.get("/api/billing");
		assert.equal(res.body.billing.plan.key, "free");
		assert.equal(res.body.billing.subscription.status, "expired");
		assert.ok(!JSON.stringify(res.body).includes("cus_hidden"));
	});

	test("only the store's own seller can see it", async () => {
		assert.equal((await request(app).get("/api/billing")).status, 401);
		const agent = request.agent(app);
		await agent.post("/api/auth/register").send({ name: "No Store", email: "nostore@x.io", password: "password123" });
		assert.equal((await agent.get("/api/billing")).status, 409, "no store yet");
	});
});
