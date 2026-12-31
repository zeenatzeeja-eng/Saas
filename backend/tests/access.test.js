import { describe, test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import express from "express";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-key";
process.env.CLOUDINARY_API_SECRET = "test-secret";
const { default: app } = await import("../src/app.js");
const { syncPlans } = await import("../src/services/planService.js");
const { periodEnded } = await import("../src/services/accessService.js");
const { requireFeature } = await import("../src/middleware/requireFeature.js");
const { errorHandler } = await import("../src/middleware/errorHandler.js");
const models = {
	User: (await import("../src/models/User.js")).User,
	Store: (await import("../src/models/Store.js")).Store,
	Plan: (await import("../src/models/Plan.js")).Plan,
	Category: (await import("../src/models/Category.js")).Category,
	Product: (await import("../src/models/Product.js")).Product,
};
const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";
const DAY = 24 * 60 * 60 * 1000;

describe("periodEnded (unit)", () => {
	const now = new Date("2027-01-10T12:00:00Z");
	test("no end date never expires", () => {
		assert.equal(periodEnded({ provider: "none", currentPeriodEnd: null }, now), false);
		assert.equal(periodEnded(undefined, now), false);
	});
	test("manual and trial periods end exactly on time", () => {
		assert.equal(periodEnded({ provider: "manual", currentPeriodEnd: new Date(now - 1000) }, now), true);
		assert.equal(periodEnded({ provider: "manual", currentPeriodEnd: new Date(now.getTime() + 1000) }, now), false);
	});
	test("Stripe gets 3 days of grace for its renewal webhook", () => {
		assert.equal(periodEnded({ provider: "stripe", currentPeriodEnd: new Date(now - 2 * DAY) }, now), false);
		assert.equal(periodEnded({ provider: "stripe", currentPeriodEnd: new Date(now - 4 * DAY) }, now), true);
	});
});

async function seller(email) {
	const agent = request.agent(app);
	await agent.post("/api/auth/register").send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	return { agent, storeId: store.body.store.id };
}

const planId = async (key) => (await models.Plan.findOne({ key }))._id;

describe("the gatekeeper (premium plans step 2)", { skip }, () => {
	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all(Object.values(models).map((M) => M.init()));
	});
	beforeEach(async () => {
		await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
		await syncPlans();
	});
	after(async () => mongoose.disconnect());

	test("a paid period that ended falls back to Free and is marked expired; data stays", async () => {
		const { agent, storeId } = await seller("exp@x.io");
		await models.Store.updateOne(
			{ _id: storeId },
			{ $set: { planId: await planId("pro"), "subscription.status": "active", "subscription.provider": "manual", "subscription.currentPeriodEnd": new Date(Date.now() - DAY) } },
		);
		const me = await agent.get("/api/stores/me");
		assert.equal(me.body.store.plan.key, "free");
		assert.equal(me.body.store.subscription.status, "expired");
		const saved = await models.Store.findById(storeId).populate("planId");
		assert.equal(saved.planId.key, "free", "moved to Free once, so admin lists agree");
		assert.equal(saved.name, "Glow Skin");
	});

	test("a paid period still running keeps the plan", async () => {
		const { agent, storeId } = await seller("run@x.io");
		await models.Store.updateOne(
			{ _id: storeId },
			{ $set: { planId: await planId("pro"), "subscription.provider": "manual", "subscription.currentPeriodEnd": new Date(Date.now() + 5 * DAY) } },
		);
		const me = await agent.get("/api/stores/me");
		assert.equal(me.body.store.plan.key, "pro");
		assert.equal(me.body.store.subscription.status, "active");
	});

	test("product limit says which plan unlocks more (Free -> Pro, Pro -> Business)", async () => {
		const { agent, storeId } = await seller("lim@x.io");
		await models.Plan.updateOne({ key: "free" }, { $set: { "limits.maxProducts": 1 } });
		await models.Plan.updateOne({ key: "pro" }, { $set: { "limits.maxProducts": 2 } });
		const cat = await agent.post("/api/categories").send({ name: "Lips" });
		const add = (n) => agent.post("/api/products").send({ name: `Lipstick ${n}`, categoryId: cat.body.category.id, price: 100000, stock: 3 });

		assert.equal((await add(1)).status, 201);
		const free = await add(2);
		assert.equal(free.status, 403);
		assert.deepEqual(
			{ code: free.body.error.code, requiredPlan: free.body.error.requiredPlan },
			{ code: "PLAN_LIMIT", requiredPlan: "pro" },
		);
		assert.match(free.body.error.message, /up to 1 products/);

		await models.Store.updateOne({ _id: storeId }, { $set: { planId: await planId("pro") } });
		assert.equal((await add(2)).status, 201);
		const pro = await add(3);
		assert.equal(pro.body.error.requiredPlan, "business");
	});

	test("an expired Pro store gets Free's product limit again", async () => {
		const { agent, storeId } = await seller("exp2@x.io");
		await models.Plan.updateOne({ key: "free" }, { $set: { "limits.maxProducts": 1 } });
		const cat = await agent.post("/api/categories").send({ name: "Lips" });
		const add = (n) => agent.post("/api/products").send({ name: `Serum ${n}`, categoryId: cat.body.category.id, price: 100000, stock: 3 });
		await models.Store.updateOne(
			{ _id: storeId },
			{ $set: { planId: await planId("pro"), "subscription.provider": "manual", "subscription.currentPeriodEnd": new Date(Date.now() + DAY) } },
		);
		assert.equal((await add(1)).status, 201);
		assert.equal((await add(2)).status, 201, "Pro allows more");
		await models.Store.updateOne({ _id: storeId }, { $set: { "subscription.currentPeriodEnd": new Date(Date.now() - DAY) } });
		assert.equal((await add(3)).status, 403, "back on Free: no new products");
		assert.equal(await models.Product.countDocuments({ storeId }), 2, "existing products are kept");
	});

	test("requireFeature locks a route until the plan has the feature", async () => {
		const { storeId } = await seller("feat@x.io");
		const mini = express();
		mini.use((req, _res, next) => {
			req.user = { storeId };
			next();
		});
		mini.get("/tracking", requireFeature("tracking"), (_req, res) => res.json({ ok: true }));
		mini.get("/domain", requireFeature("customDomain"), (_req, res) => res.json({ ok: true }));
		mini.use(errorHandler);

		const locked = await request(mini).get("/tracking");
		assert.equal(locked.status, 403);
		assert.deepEqual(locked.body.error, {
			message: "This feature needs the Pro plan. Upgrade to use it.",
			code: "PLAN_REQUIRED",
			requiredPlan: "pro",
		});
		assert.equal((await request(mini).get("/domain")).body.error.requiredPlan, "business", "custom domain is Business only");

		await models.Store.updateOne({ _id: storeId }, { $set: { planId: await planId("pro") } });
		assert.equal((await request(mini).get("/tracking")).status, 200);
		assert.equal((await request(mini).get("/domain")).status, 403);
	});
});
