import { describe, test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-key";
process.env.CLOUDINARY_API_SECRET = "test-secret";
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test";
process.env.STRIPE_PUBLISHABLE_KEY = "pk_test_x";
const { default: app } = await import("../src/app.js");
const { setStripeClient } = await import("../src/services/stripe.js");
const { User } = await import("../src/models/User.js");
const { Store } = await import("../src/models/Store.js");
const { Plan } = await import("../src/models/Plan.js");
const { Category } = await import("../src/models/Category.js");
const { Product } = await import("../src/models/Product.js");
const { Order } = await import("../src/models/Order.js");
const { CheckoutAttempt } = await import("../src/models/CheckoutAttempt.js");

const MONGODB_URI = process.env.MONGODB_URI;
const TEST_DB_NAME = "beauty-saas-test";
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

const CUSTOMER = { name: "Sana Ali", phone: "03001234567", address: "House 12, Gulberg", city: "Lahore" };
const TOKEN = "cart_token_1234567890abcd";
const CARD_CUSTOMER = { ...CUSTOMER, email: "sana@x.io" };

// Fake Stripe: remembers sessions and refunds; tests decide what each session reports.
function fakeStripe() {
	const fake = {
		sessions: new Map(),
		checkout: {
			sessions: {
				create: async (params) => {
					const id = `cs_test_${fake.sessions.size + 1}`;
					const s = { id, client_secret: `${id}_secret_x`, params, payment_status: "unpaid", status: "open", payment_intent: null };
					fake.sessions.set(id, s);
					return s;
				},
				retrieve: async (id) => fake.sessions.get(id),
			},
		},
		refunds: { list: [], create: async (p) => (fake.refunds.list.push(p), { id: "re_1" }) },
		webhooks: {
			constructEvent: (body, sig) => {
				if (sig !== "good") throw new Error("bad signature");
				return JSON.parse(body.toString());
			},
		},
	};
	return fake;
}

async function seller(email, products = [{ name: "Serum", price: 100000, stock: 5 }]) {
	const agent = request.agent(app);
	await agent.post("/api/auth/register").send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	const cat = await agent.post("/api/categories").send({ name: "Face" });
	const made = [];
	for (const p of products) {
		made.push((await agent.post("/api/products").send({ categoryId: cat.body.category.id, ...p })).body.product);
	}
	return { agent, storeId: store.body.store.id, slug: store.body.store.slug, products: made };
}

describe("payments, accounts, returns, abandoned carts, settings and admin", { skip }, () => {
	let stripe;

	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: TEST_DB_NAME });
		assert.equal(mongoose.connection.name, TEST_DB_NAME);
		await Promise.all([User.init(), Store.init(), Plan.init(), Category.init(), Product.init(), Order.init(), CheckoutAttempt.init()]);
	});

	beforeEach(async () => {
		await Promise.all(
			[User, Store, Category, Product, Order, Plan, CheckoutAttempt].map((M) => M.deleteMany({})),
		);
		await Plan.create({ key: "free", name: "Free", limits: { maxProducts: 20 } });
		stripe = fakeStripe();
		setStripeClient(stripe);
	});

	after(async () => {
		setStripeClient(null);
		await mongoose.disconnect();
	});

	async function enableCard(agent) {
		const s = await agent.get("/api/settings");
		const res = await agent.put("/api/settings").send({ ...s.body.settings, payments: { cod: true, card: true } });
		assert.equal(res.status, 200, JSON.stringify(res.body));
	}

	test("card checkout: waits for Stripe, then becomes a paid order", async () => {
		const { agent, slug, products } = await seller("card@x.io");
		const off = await request(app).post(`/api/public/stores/${slug}/orders`).send({
			items: [{ productId: products[0].id, quantity: 2 }], customer: CARD_CUSTOMER, paymentMethod: "card",
		});
		assert.equal(off.status, 400, "card is off until the seller enables it");

		await enableCard(agent);
		const noEmail = await request(app).post(`/api/public/stores/${slug}/orders`).send({
			items: [{ productId: products[0].id, quantity: 2 }], customer: CUSTOMER, paymentMethod: "card",
		});
		assert.equal(noEmail.status, 400, "card payment needs an email for the receipt");
		const res = await request(app).post(`/api/public/stores/${slug}/orders`).send({
			items: [{ productId: products[0].id, quantity: 2 }], customer: CARD_CUSTOMER, paymentMethod: "card",
		});
		assert.equal(res.status, 201, JSON.stringify(res.body));
		assert.equal(res.body.cardPayment.clientSecret, "cs_test_1_secret_x");
		assert.equal(res.body.cardPayment.publishableKey, "pk_test_x");
		const session = [...stripe.sessions.values()][0];
		assert.equal(session.params.ui_mode, "elements", "card form is shown inside the store");
		assert.equal(session.params.success_url, undefined);
		assert.equal(session.params.line_items[0].price_data.unit_amount, 100000);
		assert.equal(session.params.line_items[0].price_data.currency, "pkr");
		assert.equal((await Product.findById(products[0].id)).stock, 3, "stock is held while paying");

		// Not a real order yet: hidden from the seller's list.
		assert.equal((await agent.get("/api/orders")).body.total, 0);

		// Customer returns from Stripe; the confirmation page asks Stripe and finds it paid.
		session.payment_status = "paid";
		session.payment_intent = "pi_123";
		const page = await request(app).get(`/api/public/stores/${slug}/orders/${res.body.order.id}?token=${res.body.accessToken}`);
		assert.equal(page.body.order.status, "pending");
		assert.equal(page.body.order.paymentStatus, "paid");
		assert.equal((await agent.get("/api/orders")).body.total, 1);
	});

	test("card checkout that is never paid is cancelled and stock comes back", async () => {
		const { agent, slug, products } = await seller("expire@x.io");
		await enableCard(agent);
		const res = await request(app).post(`/api/public/stores/${slug}/orders`).send({
			items: [{ productId: products[0].id, quantity: 2 }], customer: CARD_CUSTOMER, paymentMethod: "card",
		});
		const event = { type: "checkout.session.expired", data: { object: { id: [...stripe.sessions.keys()][0] } } };
		const bad = await request(app).post("/api/webhooks/stripe").set("stripe-signature", "bad").set("Content-Type", "application/json").send(JSON.stringify(event));
		assert.equal(bad.status, 400);
		const hook = await request(app).post("/api/webhooks/stripe").set("stripe-signature", "good").set("Content-Type", "application/json").send(JSON.stringify(event));
		assert.equal(hook.status, 200);
		const order = await Order.findById(res.body.order.id);
		assert.equal(order.status, "cancelled");
		assert.equal((await Product.findById(products[0].id)).stock, 5);
	});

	test("leaving Stripe without paying releases the stock at once", async () => {
		const { agent, slug, products } = await seller("back@x.io");
		await enableCard(agent);
		stripe.checkout.sessions.expire = async (id) => {
			stripe.sessions.get(id).status = "expired";
		};
		const res = await request(app).post(`/api/public/stores/${slug}/orders`).send({
			items: [{ productId: products[0].id, quantity: 3 }], customer: CARD_CUSTOMER, paymentMethod: "card",
		});
		assert.match([...stripe.sessions.values()][0].params.return_url, /orders\/.+paid=1/);
		const bad = await request(app).post(`/api/public/stores/${slug}/orders/${res.body.order.id}/cancel-payment`).send({ token: "nope" });
		assert.equal(bad.status, 404);
		const ok = await request(app).post(`/api/public/stores/${slug}/orders/${res.body.order.id}/cancel-payment`).send({ token: res.body.accessToken });
		assert.equal(ok.body.order.status, "cancelled");
		assert.equal((await Product.findById(products[0].id)).stock, 5);
	});

	test("webhook marks a card order paid", async () => {
		const { agent, slug, products } = await seller("hook@x.io");
		await enableCard(agent);
		const res = await request(app).post(`/api/public/stores/${slug}/orders`).send({
			items: [{ productId: products[0].id, quantity: 1 }], customer: CARD_CUSTOMER, paymentMethod: "card",
		});
		const id = [...stripe.sessions.keys()][0];
		const event = { type: "checkout.session.completed", data: { object: { id, payment_status: "paid", payment_intent: "pi_9" } } };
		await request(app).post("/api/webhooks/stripe").set("stripe-signature", "good").set("Content-Type", "application/json").send(JSON.stringify(event));
		const order = await Order.findById(res.body.order.id);
		assert.deepEqual([order.status, order.paymentStatus, order.stripePaymentIntentId], ["pending", "paid", "pi_9"]);
	});

	test("shopper accounts: register, order while logged in, see only own history", async () => {
		const { slug, products } = await seller("acc@x.io");
		const shopper = request.agent(app);
		const reg = await shopper.post(`/api/public/stores/${slug}/account/register`).send({ name: "Sana", email: "sana@x.io", password: "password123" });
		assert.equal(reg.status, 201);
		const dup = await request(app).post(`/api/public/stores/${slug}/account/register`).send({ name: "Sana", email: "sana@x.io", password: "password123" });
		assert.equal(dup.status, 409);
		assert.equal((await shopper.get(`/api/public/stores/${slug}/account/me`)).body.customer.email, "sana@x.io");

		await shopper.post(`/api/public/stores/${slug}/orders`).send({ items: [{ productId: products[0].id, quantity: 1 }], customer: CUSTOMER });
		await request(app).post(`/api/public/stores/${slug}/orders`).send({ items: [{ productId: products[0].id, quantity: 1 }], customer: CUSTOMER });

		const history = await shopper.get(`/api/public/stores/${slug}/account/orders`);
		assert.equal(history.body.total, 1, "guest order is not in her history");
		assert.equal((await request(app).get(`/api/public/stores/${slug}/account/orders`)).status, 401);

		// Same email can have a separate account in another store.
		const other = await seller("acc2@x.io");
		const reg2 = await request(app).post(`/api/public/stores/${other.slug}/account/register`).send({ name: "Sana", email: "sana@x.io", password: "password123" });
		assert.equal(reg2.status, 201);
		// A shopper cookie from one store does not work in another.
		assert.equal((await shopper.get(`/api/public/stores/${other.slug}/account/me`)).body.customer, null);

		await shopper.post(`/api/public/stores/${slug}/account/logout`);
		assert.equal((await shopper.get(`/api/public/stores/${slug}/account/me`)).body.customer, null);
		const login = await shopper.post(`/api/public/stores/${slug}/account/login`).send({ email: "sana@x.io", password: "password123" });
		assert.equal(login.status, 200);

		const customers = await (await seller("acc3@x.io")).agent.get("/api/orders/customers");
		assert.equal(customers.body.total, 0, "sellers only see their own customers");
	});

	test("returns: request after delivery, approve, receive (stock back), refund by card", async () => {
		const { agent, slug, products } = await seller("ret@x.io");
		await enableCard(agent);
		const shopper = request.agent(app);
		await shopper.post(`/api/public/stores/${slug}/account/register`).send({ name: "Sana", email: "r@x.io", password: "password123" });
		const placed = await shopper.post(`/api/public/stores/${slug}/orders`).send({
			items: [{ productId: products[0].id, quantity: 2 }], customer: CARD_CUSTOMER, paymentMethod: "card",
		});
		const id = placed.body.order.id;
		const session = [...stripe.sessions.values()][0];
		Object.assign(session, { payment_status: "paid", payment_intent: "pi_ret" });
		await request(app).get(`/api/public/stores/${slug}/orders/${id}?token=${placed.body.accessToken}`);

		const early = await shopper.post(`/api/public/stores/${slug}/account/orders/${id}/return`).send({ reason: "Wrong shade sorry" });
		assert.equal(early.status, 400, "not delivered yet");
		for (const status of ["accepted", "shipped", "delivered"]) {
			await agent.patch(`/api/orders/${id}/status`).send({ status });
		}
		const detail = await shopper.get(`/api/public/stores/${slug}/account/orders/${id}`);
		assert.equal(detail.body.order.canReturn, true);
		const asked = await shopper.post(`/api/public/stores/${slug}/account/orders/${id}/return`).send({ reason: "Wrong shade sorry" });
		assert.equal(asked.status, 201);
		assert.equal((await agent.get("/api/orders/returns")).body.total, 1);

		assert.equal((await agent.patch(`/api/orders/${id}/return`).send({ status: "refunded" })).status, 400, "must be approved and received first");
		await agent.patch(`/api/orders/${id}/return`).send({ status: "approved" });
		assert.equal((await Product.findById(products[0].id)).stock, 3);
		await agent.patch(`/api/orders/${id}/return`).send({ status: "received" });
		assert.equal((await Product.findById(products[0].id)).stock, 5, "returned items are back in stock");
		const refunded = await agent.patch(`/api/orders/${id}/return`).send({ status: "refunded" });
		assert.equal(refunded.status, 200);
		assert.equal(refunded.body.order.paymentStatus, "refunded");
		assert.deepEqual(stripe.refunds.list[0], { payment_intent: "pi_ret", amount: 200000 });
		const summary = await agent.get("/api/dashboard/summary");
		assert.equal(summary.body.summary.revenue, 0, "refunded money is not counted as sales");
	});

	test("returns are refused after the return window", async () => {
		const { agent, slug, products, storeId } = await seller("late@x.io");
		await Store.updateOne({ _id: storeId }, { returnDays: 3 });
		const shopper = request.agent(app);
		await shopper.post(`/api/public/stores/${slug}/account/register`).send({ name: "Sana", email: "l@x.io", password: "password123" });
		const placed = await shopper.post(`/api/public/stores/${slug}/orders`).send({ items: [{ productId: products[0].id, quantity: 1 }], customer: CUSTOMER });
		const id = placed.body.order.id;
		for (const status of ["accepted", "shipped", "delivered"]) await agent.patch(`/api/orders/${id}/status`).send({ status });
		await Order.updateOne({ _id: id, "statusHistory.status": "delivered" }, { $set: { "statusHistory.$.at": new Date(Date.now() - 5 * 86400000) } });
		const res = await shopper.post(`/api/public/stores/${slug}/account/orders/${id}/return`).send({ reason: "Too late now" });
		assert.equal(res.status, 400);
		assert.match(res.body.error.message, /within 3 days/);
	});

	test("abandoned carts: tracked at checkout, shown after 30 minutes, gone once ordered", async () => {
		const { agent, slug, products } = await seller("ab@x.io");
		const track = (customer) =>
			request(app).post(`/api/public/stores/${slug}/cart/track`).send({ cartToken: TOKEN, items: [{ productId: products[0].id, quantity: 2 }], customer });
		assert.equal((await track({ name: "Sana" })).status, 400, "needs a phone or email");
		assert.equal((await track({ name: "Sana", phone: "0300 1234567" })).status, 204);

		assert.equal((await agent.get("/api/orders/abandoned")).body.total, 0, "too recent");
		await CheckoutAttempt.collection.updateMany({}, { $set: { updatedAt: new Date(Date.now() - 45 * 60000) } });
		const list = await agent.get("/api/orders/abandoned");
		assert.equal(list.body.total, 1);
		assert.equal(list.body.value, 200000);
		assert.equal(list.body.carts[0].customer.phone, "03001234567");

		await request(app).post(`/api/public/stores/${slug}/orders`).send({ items: [{ productId: products[0].id, quantity: 2 }], customer: CUSTOMER, cartToken: TOKEN });
		assert.equal((await agent.get("/api/orders/abandoned")).body.total, 0);
	});

	test("manual orders reserve stock and can be marked as already paid", async () => {
		const { agent, products } = await seller("man@x.io");
		const res = await agent.post("/api/orders").send({ items: [{ productId: products[0].id, quantity: 2 }], customer: CUSTOMER, paid: true, deliveryFee: 0 });
		assert.equal(res.status, 201, JSON.stringify(res.body));
		assert.deepEqual([res.body.order.source, res.body.order.paymentStatus, res.body.order.total], ["manual", "paid", 200000]);
		assert.equal((await Product.findById(products[0].id)).stock, 3);
	});

	test("settings: contact details, card needs Stripe, at least one payment method", async () => {
		const { agent, slug } = await seller("set@x.io");
		const base = (await agent.get("/api/settings")).body.settings;
		const bad = await agent.put("/api/settings").send({ ...base, payments: { cod: false, card: false } });
		assert.equal(bad.status, 400);
		const saved = await agent.put("/api/settings").send({
			...base,
			name: "Glow Skin PK",
			contact: { ...base.contact, whatsapp: "0300 7654321", email: "hi@glow.pk" },
			returnDays: 14,
		});
		assert.equal(saved.status, 200);
		const pub = await request(app).get(`/api/public/stores/${slug}`);
		assert.equal(pub.body.store.name, "Glow Skin PK");
		assert.equal(pub.body.store.contact.whatsapp, "03007654321");
		assert.equal(pub.body.store.returnDays, 14);

		setStripeClient(null);
		const noStripe = await agent.put("/api/settings").send({ ...base, payments: { cod: true, card: true } });
		assert.equal(noStripe.status, 400);
		setStripeClient(stripe);
	});

	test("super admin: stats, stores list, suspend and plans; sellers are refused", async () => {
		const shop = await seller("owner@x.io");
		await User.create({ name: "Admin", email: "admin@x.io", passwordHash: await bcrypt.hash("admin-password-1", 4), role: "super_admin" });
		const admin = request.agent(app);
		await admin.post("/api/auth/login").send({ email: "admin@x.io", password: "admin-password-1" });

		assert.equal((await shop.agent.get("/api/admin/stats")).status, 403);
		const stats = await admin.get("/api/admin/stats");
		assert.equal(stats.body.stats.stores, 1);
		const stores = await admin.get("/api/admin/stores?q=owner@x.io");
		assert.equal(stores.body.total, 1);
		assert.equal(stores.body.stores[0].owner.email, "owner@x.io");

		const suspended = await admin.patch(`/api/admin/stores/${shop.storeId}/status`).send({ status: "suspended" });
		assert.equal(suspended.status, 200);
		assert.equal((await shop.agent.get("/api/products")).status, 403);
		await admin.patch(`/api/admin/stores/${shop.storeId}/status`).send({ status: "active" });
		assert.equal((await shop.agent.get("/api/products")).status, 200);

		await Plan.create({ key: "pro", name: "Pro", limits: { maxProducts: 500 } });
		const moved = await admin.patch(`/api/admin/stores/${shop.storeId}/plan`).send({ plan: "pro" });
		assert.equal(moved.body.store.plan.key, "pro");
		const plan = await admin.put("/api/admin/plans/free").send({ name: "Starter", limits: { maxProducts: 30 }, features: { tracking: true } });
		assert.equal(plan.status, 200, JSON.stringify(plan.body));
		assert.equal(plan.body.plan.name, "Starter");
		assert.equal(plan.body.plan.limits.maxProducts, 30);
		assert.equal(plan.body.plan.features.tracking, true);
		assert.equal(plan.body.plan.features.premiumThemes, false, "fields not sent stay as they were");
		const unknown = await admin.put("/api/admin/plans/free").send({ maxProducts: 30 });
		assert.equal(unknown.status, 400, "old flat shape is refused");
		const unlimited = await admin.put("/api/admin/plans/pro").send({ limits: { maxProducts: null } });
		assert.equal(unlimited.body.plan.limits.maxProducts, null);
	});
});
