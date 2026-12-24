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
const { Order } = await import("../src/models/Order.js");

const MONGODB_URI = process.env.MONGODB_URI;
const TEST_DB_NAME = "beauty-saas-test";
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

const CUSTOMER = {
	name: "Sana Ali",
	phone: "0300 123-4567",
	address: "House 12, Street 4, Gulberg",
	city: "Lahore",
};

async function sellerWithProducts(email, products) {
	const agent = request.agent(app);
	await agent.post("/api/auth/register").send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	const cat = await agent.post("/api/categories").send({ name: "Face" });
	const created = [];
	for (const p of products) {
		const res = await agent
			.post("/api/products")
			.send({ categoryId: cat.body.category.id, ...p });
		assert.equal(res.status, 201, JSON.stringify(res.body));
		created.push(res.body.product);
	}
	return { agent, storeId: store.body.store.id, slug: store.body.store.slug, products: created };
}

const order = (slug, body) => request(app).post(`/api/public/stores/${slug}/orders`).send(body);

describe("cart, checkout and orders with database", { skip }, () => {
	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: TEST_DB_NAME });
		assert.equal(mongoose.connection.name, TEST_DB_NAME);
		await Promise.all([User.init(), Store.init(), Plan.init(), Category.init(), Product.init(), Order.init()]);
	});

	beforeEach(async () => {
		await Promise.all([
			User.deleteMany({}),
			Store.deleteMany({}),
			Category.deleteMany({}),
			Product.deleteMany({}),
			Order.deleteMany({}),
			Plan.deleteMany({}),
		]);
		await Plan.create({ key: "free", name: "Free", limits: { maxProducts: 20 } });
	});

	after(async () => mongoose.disconnect());

	test("checkout uses database prices, reduces stock and numbers orders from 1001", async () => {
		const { slug, products } = await sellerWithProducts("a@x.io", [
			{ name: "Serum", price: 150000, stock: 5 },
			{ name: "Toner", price: 90000, stock: 2 },
		]);
		const [serum, toner] = products;
		const res = await order(slug, {
			// The browser cannot change prices: only ids and quantities are read.
			items: [
				{ productId: serum.id, quantity: 2, price: 1 },
				{ productId: toner.id, quantity: 1 },
			],
			customer: CUSTOMER,
		});
		assert.equal(res.status, 201, JSON.stringify(res.body));
		assert.equal(res.body.order.orderNumber, 1001);
		assert.equal(res.body.order.total, 2 * 150000 + 90000);
		assert.ok(res.body.accessToken);

		const stocks = await Product.find({}).sort({ name: 1 });
		assert.deepEqual(stocks.map((p) => [p.name, p.stock]), [["Serum", 3], ["Toner", 1]]);

		const saved = await Order.findById(res.body.order.id);
		assert.equal(saved.customer.phone, "03001234567");
		assert.equal(saved.status, "pending");

		const second = await order(slug, { items: [{ productId: toner.id, quantity: 1 }], customer: CUSTOMER });
		assert.equal(second.body.order.orderNumber, 1002);
	});

	test("ordering more than the stock is refused and stock is unchanged", async () => {
		const { slug, products } = await sellerWithProducts("b@x.io", [{ name: "Serum", price: 1000, stock: 1 }]);
		const res = await order(slug, { items: [{ productId: products[0].id, quantity: 2 }], customer: CUSTOMER });
		assert.equal(res.status, 409);
		assert.match(res.body.error.message, /Only 1 of Serum left/);
		assert.equal(res.body.error.details[0].available, 1);
		assert.equal((await Product.findById(products[0].id)).stock, 1);
		assert.equal(await Order.countDocuments(), 0);
	});

	test("two customers racing for the last unit: only one order succeeds", async () => {
		const { slug, products } = await sellerWithProducts("race@x.io", [{ name: "Serum", price: 1000, stock: 1 }]);
		const body = { items: [{ productId: products[0].id, quantity: 1 }], customer: CUSTOMER };
		const results = await Promise.all([order(slug, body), order(slug, body)]);
		const codes = results.map((r) => r.status).sort();
		assert.deepEqual(codes, [201, 409]);
		assert.equal((await Product.findById(products[0].id)).stock, 0);
	});

	test("inactive products and other stores' products cannot be ordered", async () => {
		const a = await sellerWithProducts("c@x.io", [{ name: "Hidden", price: 1000, stock: 5, isActive: false }]);
		const b = await sellerWithProducts("d@x.io", [{ name: "Other", price: 1000, stock: 5 }]);
		for (const productId of [a.products[0].id, b.products[0].id]) {
			const res = await order(a.slug, { items: [{ productId, quantity: 1 }], customer: CUSTOMER });
			assert.equal(res.status, 409);
		}
	});

	test("bad customer details are a 400", async () => {
		const { slug, products } = await sellerWithProducts("e@x.io", [{ name: "Serum", price: 1000, stock: 5 }]);
		for (const customer of [
			{ ...CUSTOMER, phone: "12" },
			{ ...CUSTOMER, name: "" },
			{ ...CUSTOMER, address: "" },
			{ ...CUSTOMER, email: "nope" },
		]) {
			const res = await order(slug, { items: [{ productId: products[0].id, quantity: 1 }], customer });
			assert.equal(res.status, 400, JSON.stringify(customer));
		}
		const empty = await order(slug, { items: [], customer: CUSTOMER });
		assert.equal(empty.status, 400);
	});

	test("delivery fee is added, and free above the threshold", async () => {
		const { agent, slug, products } = await sellerWithProducts("f@x.io", [{ name: "Serum", price: 100000, stock: 10 }]);
		const saved = await agent.put("/api/storefront/delivery").send({ fee: 25000, freeOver: 300000 });
		assert.equal(saved.status, 200);

		const quote = (quantity) =>
			request(app)
				.post(`/api/public/stores/${slug}/cart/quote`)
				.send({ items: [{ productId: products[0].id, quantity }] });
		const small = await quote(1);
		assert.deepEqual([small.body.subtotal, small.body.deliveryFee, small.body.total], [100000, 25000, 125000]);
		const big = await quote(3);
		assert.deepEqual([big.body.deliveryFee, big.body.total], [0, 300000]);

		const placed = await order(slug, { items: [{ productId: products[0].id, quantity: 1 }], customer: CUSTOMER });
		assert.equal(placed.body.order.total, 125000);
	});

	test("confirmation page needs the secret token", async () => {
		const { slug, products } = await sellerWithProducts("g@x.io", [{ name: "Serum", price: 1000, stock: 5 }]);
		const placed = await order(slug, { items: [{ productId: products[0].id, quantity: 1 }], customer: CUSTOMER });
		const { id } = placed.body.order;
		const url = `/api/public/stores/${slug}/orders/${id}`;
		assert.equal((await request(app).get(url)).status, 404);
		assert.equal((await request(app).get(`${url}?token=wrong`)).status, 404);
		const ok = await request(app).get(`${url}?token=${placed.body.accessToken}`);
		assert.equal(ok.status, 200);
		assert.equal(ok.body.order.orderNumber, 1001);
		assert.equal(ok.body.order.accessToken, undefined);
	});

	test("seller sees only their orders, with counts, search and status changes", async () => {
		const a = await sellerWithProducts("h@x.io", [{ name: "Serum", price: 1000, stock: 10 }]);
		const b = await sellerWithProducts("i@x.io", [{ name: "Other", price: 1000, stock: 10 }]);
		const placed = await order(a.slug, { items: [{ productId: a.products[0].id, quantity: 3 }], customer: CUSTOMER });
		await order(b.slug, { items: [{ productId: b.products[0].id, quantity: 1 }], customer: CUSTOMER });
		const id = placed.body.order.id;

		const list = await a.agent.get("/api/orders");
		assert.equal(list.body.total, 1);
		assert.equal(list.body.counts.pending, 1);
		assert.equal((await a.agent.get("/api/orders?q=sana")).body.total, 1);
		assert.equal((await a.agent.get("/api/orders?q=%231001")).body.total, 1);
		assert.equal((await a.agent.get("/api/orders?q=nobody")).body.total, 0);
		assert.equal((await b.agent.get(`/api/orders/${id}`)).status, 404);

		// pending -> delivered is not allowed
		assert.equal((await a.agent.patch(`/api/orders/${id}/status`).send({ status: "delivered" })).status, 400);
		for (const status of ["accepted", "shipped", "delivered"]) {
			const res = await a.agent.patch(`/api/orders/${id}/status`).send({ status });
			assert.equal(res.status, 200);
			assert.equal(res.body.order.status, status);
		}
		const done = await a.agent.get(`/api/orders/${id}`);
		assert.equal(done.body.order.paymentStatus, "paid");
		assert.deepEqual(done.body.order.statusHistory.map((h) => h.status), ["pending", "accepted", "shipped", "delivered"]);
		// delivered is final
		assert.equal((await a.agent.patch(`/api/orders/${id}/status`).send({ status: "cancelled" })).status, 400);

		const summary = await a.agent.get("/api/dashboard/summary");
		assert.equal(summary.body.summary.ordersCount, 1);
		assert.equal(summary.body.summary.revenue, 3000);
	});

	test("cancelling an order puts the stock back", async () => {
		const { agent, slug, products } = await sellerWithProducts("j@x.io", [{ name: "Serum", price: 1000, stock: 4 }]);
		const placed = await order(slug, { items: [{ productId: products[0].id, quantity: 3 }], customer: CUSTOMER });
		assert.equal((await Product.findById(products[0].id)).stock, 1);
		const res = await agent.patch(`/api/orders/${placed.body.order.id}/status`).send({ status: "cancelled", note: "Customer asked" });
		assert.equal(res.status, 200);
		assert.equal((await Product.findById(products[0].id)).stock, 4);
		const summary = await agent.get("/api/dashboard/summary");
		assert.equal(summary.body.summary.ordersCount, 0);
	});

	test("a suspended store cannot take orders", async () => {
		const { storeId, slug, products } = await sellerWithProducts("k@x.io", [{ name: "Serum", price: 1000, stock: 4 }]);
		await Store.updateOne({ _id: storeId }, { status: "suspended" });
		const res = await order(slug, { items: [{ productId: products[0].id, quantity: 1 }], customer: CUSTOMER });
		assert.equal(res.status, 404);
	});
});
