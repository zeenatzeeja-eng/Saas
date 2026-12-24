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
const models = {
	User: (await import("../src/models/User.js")).User,
	Store: (await import("../src/models/Store.js")).Store,
	Plan: (await import("../src/models/Plan.js")).Plan,
	Category: (await import("../src/models/Category.js")).Category,
	Product: (await import("../src/models/Product.js")).Product,
	Order: (await import("../src/models/Order.js")).Order,
};
const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";
const CUSTOMER = { name: "Sana Ali", phone: "03001234567", address: "House 12, Gulberg", city: "Lahore" };

const OPTIONS = [
	{ name: "Shade", values: ["Ruby", "Nude"] },
	{ name: "Size", values: ["Mini", "Full"] },
];
const VARIANTS = [
	{ values: ["Ruby", "Mini"], price: 90000, stock: 2, sku: "LIP-RM" },
	{ values: ["Ruby", "Full"], price: 150000, comparePrice: 180000, stock: 5 },
	{ values: ["Nude", "Mini"], price: 90000, stock: 0 },
	{ values: ["Nude", "Full"], price: 150000, stock: 3, isActive: false },
];

async function seller(email) {
	const agent = request.agent(app);
	await agent.post("/api/auth/register").send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	const cat = await agent.post("/api/categories").send({ name: "Lips" });
	return { agent, slug: store.body.store.slug, categoryId: cat.body.category.id };
}

describe("variants, storefront search and attributes", { skip }, () => {
	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all(Object.values(models).map((M) => M.init()));
	});
	beforeEach(async () => {
		await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
		await models.Plan.create({ key: "free", name: "Free", limits: { maxProducts: 20 } });
	});
	after(async () => mongoose.disconnect());

	test("product with variants: summary price/stock come from active variants", async () => {
		const { agent, categoryId } = await seller("v1@x.io");
		const res = await agent.post("/api/products").send({ name: "Velvet Lipstick", categoryId, options: OPTIONS, variants: VARIANTS });
		assert.equal(res.status, 201, JSON.stringify(res.body));
		const p = res.body.product;
		assert.equal(p.variants.length, 4);
		assert.equal(p.price, 90000, "lowest active price");
		assert.equal(p.stock, 7, "total stock of active variants (inactive Nude/Full not counted)");
		assert.equal(p.variants[0].title, "Ruby / Mini");

		// Multipart forms send JSON strings.
		const viaForm = await agent
			.post("/api/products")
			.field("name", "Silk Lipstick")
			.field("categoryId", categoryId)
			.field("options", JSON.stringify(OPTIONS))
			.field("variants", JSON.stringify(VARIANTS.slice(0, 2)));
		assert.equal(viaForm.status, 201, JSON.stringify(viaForm.body));
	});

	test("bad variant data is refused", async () => {
		const { agent, categoryId } = await seller("v2@x.io");
		const cases = [
			{ options: OPTIONS, variants: [{ values: ["Blue", "Mini"], price: 100, stock: 1 }] },
			{ options: OPTIONS, variants: [VARIANTS[0], VARIANTS[0]] },
			{ options: OPTIONS, variants: [{ ...VARIANTS[0], comparePrice: 100 }] },
			{ options: OPTIONS, variants: [] },
			{ options: [{ name: "Shade", values: [] }], variants: [] },
			{ options: [OPTIONS[0], OPTIONS[0]], variants: [] },
		];
		for (const body of cases) {
			const res = await agent.post("/api/products").send({ name: "Bad", categoryId, ...body });
			assert.equal(res.status, 400, JSON.stringify(body));
		}
	});

	test("checkout needs a variant, reserves that variant's stock, cancel puts it back", async () => {
		const { agent, slug, categoryId } = await seller("v3@x.io");
		const p = (await agent.post("/api/products").send({ name: "Velvet Lipstick", categoryId, options: OPTIONS, variants: VARIANTS })).body.product;
		const [rubyMini, rubyFull, nudeMini, nudeFull] = p.variants;
		const order = (items) => request(app).post(`/api/public/stores/${slug}/orders`).send({ items, customer: CUSTOMER });

		assert.match((await order([{ productId: p.id, quantity: 1 }])).body.error.message, /Choose an option/);
		assert.match((await order([{ productId: p.id, variantId: nudeMini.id, quantity: 1 }])).body.error.message, /sold out/);
		assert.equal((await order([{ productId: p.id, variantId: nudeFull.id, quantity: 1 }])).status, 409, "inactive variant");
		assert.match((await order([{ productId: p.id, variantId: rubyMini.id, quantity: 3 }])).body.error.message, /Only 2 of Velvet Lipstick \(Ruby \/ Mini\)/);

		const ok = await order([
			{ productId: p.id, variantId: rubyFull.id, quantity: 2 },
			{ productId: p.id, variantId: rubyMini.id, quantity: 1 },
		]);
		assert.equal(ok.status, 201, JSON.stringify(ok.body));
		assert.equal(ok.body.order.total, 2 * 150000 + 90000);
		const saved = await models.Order.findById(ok.body.order.id);
		assert.deepEqual(saved.items.map((i) => i.variantTitle), ["Ruby / Full", "Ruby / Mini"]);

		let fresh = await models.Product.findById(p.id);
		assert.deepEqual(fresh.variants.map((v) => v.stock), [1, 3, 0, 3]);
		assert.equal(fresh.stock, 4);

		await agent.patch(`/api/orders/${ok.body.order.id}/status`).send({ status: "cancelled" });
		fresh = await models.Product.findById(p.id);
		assert.deepEqual(fresh.variants.map((v) => v.stock), [2, 5, 0, 3]);
		assert.equal(fresh.stock, 7);
	});

	test("storefront: product shows only active variants; search, category filter and sort", async () => {
		const { agent, slug, categoryId } = await seller("v4@x.io");
		const face = (await agent.post("/api/categories").send({ name: "Face" })).body.category;
		const lip = (await agent.post("/api/products").send({ name: "Velvet Lipstick", categoryId, options: OPTIONS, variants: VARIANTS })).body.product;
		await agent.post("/api/products").send({ name: "Rose Serum", categoryId: face.id, price: 300000, stock: 4 });
		await agent.post("/api/products").send({ name: "Night Cream", categoryId: face.id, price: 50000, stock: 0 });
		await agent.post("/api/products").send({ name: "Hidden Toner", categoryId: face.id, price: 1000, stock: 4, isActive: false });

		const pub = await request(app).get(`/api/public/stores/${slug}/products/${lip.id}`);
		assert.equal(pub.body.product.variants.length, 3);

		const all = await request(app).get(`/api/public/stores/${slug}/products`);
		assert.equal(all.body.total, 3);
		assert.deepEqual(all.body.facets.categories.map((c) => c.slug).sort(), ["face", "lips"]);
		const cheap = await request(app).get(`/api/public/stores/${slug}/products?sort=price_asc`);
		assert.deepEqual(cheap.body.products.map((p) => p.name), ["Night Cream", "Velvet Lipstick", "Rose Serum"]);
		assert.equal((await request(app).get(`/api/public/stores/${slug}/products?q=rose`)).body.products[0].name, "Rose Serum");
		assert.equal((await request(app).get(`/api/public/stores/${slug}/products?category=face&inStock=1`)).body.total, 1);
	});

	test("attributes are saved per store and names must differ", async () => {
		const { agent } = await seller("v5@x.io");
		const ok = await agent.put("/api/settings/attributes").send({ attributes: [{ name: "Shade", values: ["Ruby", "Nude", "Ruby"] }] });
		assert.equal(ok.status, 200);
		assert.deepEqual(ok.body.attributes, [{ name: "Shade", values: ["Ruby", "Nude"] }]);
		const dup = await agent.put("/api/settings/attributes").send({ attributes: [{ name: "Size", values: ["S"] }, { name: "size", values: ["M"] }] });
		assert.equal(dup.status, 400);
	});
});
