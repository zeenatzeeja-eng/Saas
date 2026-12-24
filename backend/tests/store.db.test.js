import { describe, test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
const { default: app } = await import("../src/app.js");
const { User } = await import("../src/models/User.js");
const { Store } = await import("../src/models/Store.js");
const { Plan } = await import("../src/models/Plan.js");

// Read after the imports above, because importing env.js loads the .env file.
const MONGODB_URI = process.env.MONGODB_URI;
const TEST_DB_NAME = "beauty-saas-test";
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

// A logged-in seller. The agent keeps the cookie between requests.
async function sellerAgent(email) {
	const agent = request.agent(app);
	const res = await agent
		.post("/api/auth/register")
		.send({ name: "Seller", email, password: "password123" });
	return { agent, userId: res.body.user.id };
}

describe("store onboarding with database", { skip }, () => {
	before(async () => {
		// Same cluster, separate database. dbName overrides any name inside the URI.
		await mongoose.connect(MONGODB_URI, { dbName: TEST_DB_NAME });
		// These tests delete users and stores, so stop unless we are on the test database.
		assert.equal(mongoose.connection.name, TEST_DB_NAME);
		await Promise.all([User.init(), Store.init(), Plan.init()]);
		await Plan.updateOne(
			{ key: "free" },
			{ $set: { name: "Free", limits: { maxProducts: 20 } } },
			{ upsert: true },
		);
	});

	beforeEach(async () => {
		await User.deleteMany({});
		await Store.deleteMany({});
	});

	after(async () => {
		await mongoose.disconnect();
	});

	test("a seller creates a store on the Free plan", async () => {
		const { agent } = await sellerAgent("a@example.com");
		const res = await agent.post("/api/stores").send({ name: "Glow Skin" });
		assert.equal(res.status, 201);
		assert.match(res.body.store.slug, /^glow-skin-\d{4}$/);
		assert.equal(res.body.store.status, "active");
		assert.equal(res.body.store.plan.key, "free");
	});

	test("after creating a store, the seller no longer needs onboarding", async () => {
		const { agent } = await sellerAgent("a@example.com");
		const created = await agent.post("/api/stores").send({ name: "Glow Skin" });

		const me = await agent.get("/api/auth/me");
		assert.equal(me.body.user.storeId, created.body.store.id);
		assert.equal(me.body.needsOnboarding, false);

		const mine = await agent.get("/api/stores/me");
		assert.equal(mine.status, 200);
		assert.equal(mine.body.store.id, created.body.store.id);
	});

	test("GET /api/stores/me returns 404 before a store exists", async () => {
		const { agent } = await sellerAgent("a@example.com");
		const res = await agent.get("/api/stores/me");
		assert.equal(res.status, 404);
	});

	test("a second store for the same seller returns 409", async () => {
		const { agent } = await sellerAgent("a@example.com");
		await agent.post("/api/stores").send({ name: "Glow Skin" });
		const res = await agent.post("/api/stores").send({ name: "Another Store" });
		assert.equal(res.status, 409);
		assert.equal(await Store.countDocuments({}), 1);
	});

	test("the client cannot choose owner, slug or plan", async () => {
		const other = await sellerAgent("other@example.com");
		const { agent, userId } = await sellerAgent("a@example.com");
		const res = await agent.post("/api/stores").send({
			name: "Glow Skin",
			ownerId: other.userId,
			slug: "hacked",
		});
		assert.equal(res.status, 201);
		assert.notEqual(res.body.store.slug, "hacked");
		const saved = await Store.findById(res.body.store.id);
		assert.equal(String(saved.ownerId), userId);
	});

	test("two requests at the same time create exactly one store", async () => {
		const { agent, userId } = await sellerAgent("a@example.com");
		const [first, second] = await Promise.all([
			agent.post("/api/stores").send({ name: "Glow Skin" }),
			agent.post("/api/stores").send({ name: "Glow Skin" }),
		]);
		assert.deepEqual([first.status, second.status].sort(), [201, 409]);
		assert.equal(await Store.countDocuments({ ownerId: userId }), 1);
		const user = await User.findById(userId);
		assert.ok(user.storeId);
	});

	test("each seller only sees their own store", async () => {
		const a = await sellerAgent("a@example.com");
		const b = await sellerAgent("b@example.com");
		const storeA = await a.agent.post("/api/stores").send({ name: "Store A" });
		const storeB = await b.agent.post("/api/stores").send({ name: "Store B" });
		const seenByB = await b.agent.get("/api/stores/me");
		assert.equal(seenByB.body.store.id, storeB.body.store.id);
		assert.notEqual(seenByB.body.store.id, storeA.body.store.id);
	});

	test("a super admin cannot use the seller store route", async () => {
		const passwordHash = await bcrypt.hash("password123", 4);
		await User.create({
			name: "Admin",
			email: "admin@example.com",
			passwordHash,
			role: "super_admin",
		});
		const agent = request.agent(app);
		await agent
			.post("/api/auth/login")
			.send({ email: "admin@example.com", password: "password123" });
		const res = await agent.post("/api/stores").send({ name: "Glow Skin" });
		assert.equal(res.status, 403);
	});
});
