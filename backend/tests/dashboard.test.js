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
const { User } = await import("../src/models/User.js");
const { Store } = await import("../src/models/Store.js");
const { Plan } = await import("../src/models/Plan.js");
const { Category } = await import("../src/models/Category.js");
const { Product } = await import("../src/models/Product.js");

const MONGODB_URI = process.env.MONGODB_URI;
const TEST_DB_NAME = "beauty-saas-test";
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

async function sellerWithStore(email) {
	const agent = request.agent(app);
	await agent
		.post("/api/auth/register")
		.send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	return { agent, storeId: store.body.store.id };
}

describe("dashboard summary with database", { skip }, () => {
	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: TEST_DB_NAME });
		assert.equal(mongoose.connection.name, TEST_DB_NAME);
		await Promise.all([
			User.init(),
			Store.init(),
			Plan.init(),
			Category.init(),
			Product.init(),
		]);
	});

	beforeEach(async () => {
		await Promise.all([
			User.deleteMany({}),
			Store.deleteMany({}),
			Category.deleteMany({}),
			Product.deleteMany({}),
		]);
	});

	after(async () => {
		await mongoose.disconnect();
	});

	test("counts products and categories of this store only", async () => {
		const a = await sellerWithStore("a@example.com");
		const b = await sellerWithStore("b@example.com");

		const catA = await Category.create({
			storeId: a.storeId,
			name: "Makeup",
			slug: "makeup",
		});
		const catB = await Category.create({
			storeId: b.storeId,
			name: "Hair",
			slug: "hair",
		});

		await Product.create({
			storeId: a.storeId,
			categoryId: catA._id,
			name: "Lipstick",
			slug: "lipstick",
			price: 150000,
			stock: 40,
			isActive: true,
		});
		await Product.create({
			storeId: a.storeId,
			categoryId: catA._id,
			name: "Blush",
			slug: "blush",
			price: 90000,
			stock: 0,
			isActive: false,
		});
		await Product.create({
			storeId: b.storeId,
			categoryId: catB._id,
			name: "Shampoo",
			slug: "shampoo",
			price: 120000,
			stock: 3,
			isActive: true,
		});

		const res = await a.agent.get("/api/dashboard/summary");
		assert.equal(res.status, 200);
		const s = res.body.summary;
		assert.equal(s.productsCount, 2);
		assert.equal(s.activeProductsCount, 1);
		assert.equal(s.outOfStockCount, 1);
		assert.equal(s.lowStockCount, 0);
		assert.equal(s.categoriesCount, 1);
		assert.equal(s.ordersCount, 0);
		assert.equal(s.revenue, 0);
	});

	test("low stock counts products with 1 to 5 units", async () => {
		const a = await sellerWithStore("a@example.com");
		const cat = await Category.create({
			storeId: a.storeId,
			name: "Makeup",
			slug: "makeup",
		});
		await Product.create({
			storeId: a.storeId,
			categoryId: cat._id,
			name: "Lipstick",
			slug: "lipstick",
			price: 150000,
			stock: 3,
		});
		const res = await a.agent.get("/api/dashboard/summary");
		assert.equal(res.body.summary.lowStockCount, 1);
	});

	test("without a cookie the route returns 401", async () => {
		const { default: supertest } = await import("supertest");
		const res = await supertest(app).get("/api/dashboard/summary");
		assert.equal(res.status, 401);
	});
});
