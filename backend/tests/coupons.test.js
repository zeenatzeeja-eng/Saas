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
const { setStripeClient } = await import("../src/services/stripe.js");
const models = {
	User: (await import("../src/models/User.js")).User,
	Store: (await import("../src/models/Store.js")).Store,
	Plan: (await import("../src/models/Plan.js")).Plan,
	Category: (await import("../src/models/Category.js")).Category,
	Product: (await import("../src/models/Product.js")).Product,
	Order: (await import("../src/models/Order.js")).Order,
	Coupon: (await import("../src/models/Coupon.js")).Coupon,
};

const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";
const CUSTOMER = { name: "Sana Ali", phone: "03001234567", address: "House 12, Gulberg", city: "Lahore" };

async function seller(email) {
	const agent = request.agent(app);
	await agent.post("/api/auth/register").send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	const cat = await agent.post("/api/categories").send({ name: "Face" });
	const p = await agent.post("/api/products").send({ categoryId: cat.body.category.id, name: "Serum", price: 100000, stock: 50 });
	await agent.put("/api/storefront/delivery").send({ fee: 20000, freeOver: 500000 });
	return { agent, slug: store.body.store.slug, productId: p.body.product.id };
}

describe("coupons", { skip }, () => {
	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all(Object.values(models).map((M) => M.init()));
	});
	beforeEach(async () => {
		await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
		await models.Plan.create({ key: "free", name: "Free", limits: { maxProducts: 20 } });
	});
	after(async () => {
		setStripeClient(null);
		await mongoose.disconnect();
	});

	const quote = (slug, productId, quantity, couponCode) =>
		request(app).post(`/api/public/stores/${slug}/cart/quote`).send({ items: [{ productId, quantity }], couponCode });
	const order = (slug, productId, quantity, couponCode, extra = {}) =>
		request(app).post(`/api/public/stores/${slug}/orders`).send({ items: [{ productId, quantity }], customer: CUSTOMER, couponCode, ...extra });

	test("seller creates codes; codes are unique per store and validated", async () => {
		const { agent } = await seller("c1@x.io");
		const ok = await agent.post("/api/coupons").send({ code: "glow10", type: "percent", value: 10 });
		assert.equal(ok.status, 201);
		assert.equal(ok.body.coupon.code, "GLOW10");
		assert.equal((await agent.post("/api/coupons").send({ code: "GLOW10", type: "fixed", value: 500 })).status, 409);
		assert.equal((await agent.post("/api/coupons").send({ code: "BIG", type: "percent", value: 150 })).status, 400);
		assert.equal((await agent.post("/api/coupons").send({ code: "a b", type: "fixed", value: 5 })).status, 400);
		assert.equal((await agent.get("/api/coupons")).body.coupons.length, 1);
	});

	test("percent code lowers the total; delivery threshold uses the discounted amount", async () => {
		const { agent, slug, productId } = await seller("c2@x.io");
		await agent.post("/api/coupons").send({ code: "GLOW10", type: "percent", value: 10 });
		const q = await quote(slug, productId, 5, "glow10");
		// 5 x 1000 = 5000; -10% = 4500, under the 5000 free-delivery line, so delivery 200 applies
		assert.deepEqual([q.body.subtotal, q.body.discount, q.body.deliveryFee, q.body.total], [500000, 50000, 20000, 470000]);
		assert.equal(q.body.coupon.valid, true);

		const res = await order(slug, productId, 5, "GLOW10");
		assert.equal(res.status, 201);
		assert.equal(res.body.order.total, 470000);
		const saved = await models.Order.findById(res.body.order.id);
		assert.equal(saved.coupon.code, "GLOW10");
		assert.equal((await models.Coupon.findOne()).usedCount, 1);
	});

	test("fixed and free delivery codes, minimum spend and expiry", async () => {
		const { agent, slug, productId } = await seller("c3@x.io");
		await agent.post("/api/coupons").send({ code: "SAVE300", type: "fixed", value: 30000, minSubtotal: 200000 });
		await agent.post("/api/coupons").send({ code: "SHIPFREE", type: "free_delivery" });
		await agent.post("/api/coupons").send({ code: "OLD", type: "fixed", value: 100, endsAt: "2020-01-01" });

		const small = await quote(slug, productId, 1, "SAVE300");
		assert.equal(small.body.coupon.valid, false);
		assert.match(small.body.coupon.message, /Spend at least Rs 2,000/);
		assert.equal(small.body.discount, 0);
		assert.equal((await order(slug, productId, 1, "SAVE300")).status, 400, "checkout refuses an invalid code");

		assert.equal((await quote(slug, productId, 2, "SAVE300")).body.discount, 30000);
		const free = await quote(slug, productId, 1, "SHIPFREE");
		assert.deepEqual([free.body.deliveryFee, free.body.total], [0, 100000]);
		assert.match((await quote(slug, productId, 1, "OLD")).body.coupon.message, /expired/);
		assert.match((await quote(slug, productId, 1, "NOPE")).body.coupon.message, /not valid/);
	});

	test("usage limit holds under a race, and a cancelled order gives the use back", async () => {
		const { agent, slug, productId } = await seller("c4@x.io");
		await agent.post("/api/coupons").send({ code: "ONCE", type: "fixed", value: 1000, maxUses: 1 });
		const results = await Promise.all([order(slug, productId, 1, "ONCE"), order(slug, productId, 1, "ONCE")]);
		assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
		assert.equal((await models.Product.findOne()).stock, 49, "the failed order reserved no stock");

		const placed = results.find((r) => r.status === 201);
		await agent.patch(`/api/orders/${placed.body.order.id}/status`).send({ status: "cancelled" });
		assert.equal((await models.Coupon.findOne()).usedCount, 0);
		assert.equal((await order(slug, productId, 1, "ONCE")).status, 201);
	});

	test("card checkout passes the discount to Stripe", async () => {
		const created = [];
		setStripeClient({
			coupons: { create: async (p) => (created.push(p), { id: "co_1" }) },
			checkout: { sessions: { create: async (p) => ({ id: "cs_1", client_secret: "cs_1_secret", params: p }) } },
		});
		const { agent, slug, productId } = await seller("c5@x.io");
		const s = (await agent.get("/api/settings")).body.settings;
		await agent.put("/api/settings").send({ ...s, payments: { cod: true, card: true } });
		await agent.post("/api/coupons").send({ code: "CARD5", type: "percent", value: 5 });
		const res = await order(slug, productId, 2, "CARD5", { paymentMethod: "card", customer: { ...CUSTOMER, email: "sana@x.io" } });
		assert.equal(res.status, 201, JSON.stringify(res.body));
		assert.deepEqual(created[0], { amount_off: 10000, currency: "pkr", duration: "once", name: "Code CARD5" });
		setStripeClient(null);
	});
});
