import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
const { default: app } = await import("../src/app.js");
const { backfillVariantKeys, parseFilters } = await import("../src/services/productFilterService.js");
const models = {
	User: (await import("../src/models/User.js")).User,
	Store: (await import("../src/models/Store.js")).Store,
	Plan: (await import("../src/models/Plan.js")).Plan,
	Category: (await import("../src/models/Category.js")).Category,
	Product: (await import("../src/models/Product.js")).Product,
};
const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

const OPTIONS = [
	{ name: "Shade", values: ["Nude", "Ruby", "Coral"] },
	{ name: "Size", values: ["Mini", "Full"] },
];
const v = (shade, size, stock, price = 100000, extra = {}) => ({ values: [shade, size], stock, price, ...extra });

describe("storefront product filters", { skip }, () => {
	let slug;
	const ids = {};
	const names = (res) => res.body.products.map((p) => p.name).sort();
	const get = (qs) => request(app).get(`/api/public/stores/${slug}/products?${qs}`);

	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all(Object.values(models).map((M) => M.init()));
		await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
		await models.Plan.create({ key: "free", name: "Free", limits: { maxProducts: 50 } });

		const agent = request.agent(app);
		await agent.post("/api/auth/register").send({ name: "Seller", email: "f@x.io", password: "password123" });
		const st = await agent.post("/api/stores").send({ name: "Glow" });
		assert.equal(st.status, 201, JSON.stringify(st.body));
		slug = st.body.store.slug;
		const lips = (await agent.post("/api/categories").send({ name: "Lips" })).body.category;
		const matte = (await agent.post("/api/categories").send({ name: "Matte", parentId: lips.id })).body.category;
		const face = (await agent.post("/api/categories").send({ name: "Face" })).body.category;
		const hidden = (await agent.post("/api/categories").send({ name: "Hidden", isActive: false })).body.category;

		const add = async (body) => {
			const res = await agent.post("/api/products").send(body);
			assert.equal(res.status, 201, JSON.stringify(res.body));
			ids[body.name] = res.body.product.id;
		};
		// Nude only in Mini; Ruby in Full.
		await add({ name: "Velvet", categoryId: lips.id, options: OPTIONS, variants: [v("Nude", "Mini", 5), v("Ruby", "Full", 5, 150000)] });
		// Nude Full exists but is sold out; Coral Full on sale.
		await add({ name: "Silk", categoryId: matte.id, options: OPTIONS, variants: [v("Nude", "Full", 0, 120000), v("Coral", "Full", 3, 90000, { comparePrice: 130000 })] });
		// Plain products, no variants.
		await add({ name: "Serum", categoryId: face.id, price: 250000, stock: 4 });
		await add({ name: "Cream", categoryId: face.id, price: 50000, comparePrice: 80000, stock: 0 });
		await add({ name: "Secret", categoryId: hidden.id, price: 1000, stock: 9 });
		await add({ name: "Off", categoryId: face.id, price: 1000, stock: 9, isActive: false });
	});
	after(async () => mongoose.disconnect());

	test("no filters: only active products in visible categories, with category counts rolled up", async () => {
		const res = await get("");
		assert.deepEqual(names(res), ["Cream", "Serum", "Silk", "Velvet"]);
		assert.equal(res.body.total, 4);
		assert.deepEqual(res.body.facets.categories.map((c) => [c.slug, c.count]), [["face", 2], ["lips", 2]]);
		assert.deepEqual(res.body.facets.price, { min: 50000, max: 250000 });
		assert.equal(res.body.facets.sale, 2);
		assert.equal(res.body.facets.inStock, 3);
		assert.ok(res.body.store && res.body.theme && res.body.menus, "page shell included");
	});

	test("option labels keep the seller's spelling; counts per value", async () => {
		const res = await get("");
		const shade = res.body.facets.options.find((g) => g.key === "shade");
		assert.equal(shade.name, "Shade");
		assert.deepEqual(shade.values.map((x) => [x.value, x.count]), [["Coral", 1], ["Nude", 2], ["Ruby", 1]]);
	});

	test("OR inside a filter, AND between filters, on the same variant", async () => {
		assert.deepEqual(names(await get("o.shade=nude")), ["Silk", "Velvet"]);
		assert.deepEqual(names(await get("o.shade=ruby&o.shade=coral")), ["Silk", "Velvet"], "repeated params");
		assert.deepEqual(names(await get("o.shade=ruby,coral")), ["Silk", "Velvet"], "comma list");
		// Velvet has Nude (Mini) and Full (Ruby) but no Nude+Full variant: excluded.
		assert.deepEqual(names(await get("o.shade=nude&o.size=full")), ["Silk"]);
		// Silk's Nude+Full is sold out: excluded with inStock.
		assert.deepEqual(names(await get("o.shade=nude&o.size=full&inStock=1")), []);
		assert.deepEqual(names(await get("o.shade=nude&inStock=1")), ["Velvet"]);
	});

	test("counts ignore their own ticks so other choices never show 0", async () => {
		const res = await get("o.shade=nude");
		const shade = res.body.facets.options.find((g) => g.key === "shade");
		assert.deepEqual(shade.values.map((x) => [x.value, x.count, x.selected]), [
			["Coral", 1, false],
			["Nude", 2, true],
			["Ruby", 1, false],
		]);
		// Size counts DO follow the shade choice.
		const size = res.body.facets.options.find((g) => g.key === "size");
		assert.deepEqual(size.values.map((x) => [x.value, x.count]), [["Full", 1], ["Mini", 1]]);
	});

	test("price (Rupees), sale, stock, category with subcategories, search and sort", async () => {
		// A product's price is its cheapest active variant (Silk: Rs 900).
		assert.deepEqual(names(await get("min=900&max=1000")), ["Silk", "Velvet"]);
		assert.deepEqual(names(await get("min=1000&max=1500")), ["Velvet"]);
		assert.deepEqual(names(await get("min=1000&max=900")), ["Silk", "Velvet"], "min/max swapped");
		assert.deepEqual(names(await get("sale=1")), ["Cream", "Silk"]);
		assert.deepEqual(names(await get("inStock=1")), ["Serum", "Silk", "Velvet"]);
		assert.deepEqual(names(await get("category=lips")), ["Silk", "Velvet"], "includes the Matte subcategory");
		const lips = await get("category=lips");
		assert.equal(lips.body.category.name, "Lips");
		assert.deepEqual(lips.body.facets.categories.map((c) => c.count), [2, 2], "category counts ignore the category tick");
		assert.deepEqual(names(await get("q=ser")), ["Serum"]);
		const cheap = await get("sort=price_asc");
		assert.deepEqual(cheap.body.products.map((p) => p.name), ["Cream", "Silk", "Velvet", "Serum"]);
		assert.equal((await get("category=nope")).status, 404);
	});

	test("junk input is cleaned, never passed to the database", () => {
		const f = parseFilters({
			q: { $ne: 1 },
			min: "-5",
			max: "abc",
			sort: "drop",
			"o.$where": "1",
			"o.Skin Type": ["Oily", "DRY"],
			page: "99999",
		});
		assert.equal(f.q, "");
		assert.equal(f.min, null);
		assert.equal(f.max, null);
		assert.equal(f.sort, "newest");
		assert.deepEqual(f.options["skin-type"], ["oily", "dry"]);
		assert.ok(Object.keys(f.options).every((k) => /^[a-z0-9-]+$/.test(k)), "group names are plain slugs, never $ operators");
		assert.equal(f.page, 500);
	});

	test("seller list: status, low stock and on-sale filters", async () => {
		const agent = request.agent(app);
		await agent.post("/api/auth/login").send({ email: "f@x.io", password: "password123" });
		const list = async (qs) => (await agent.get(`/api/products?${qs}`)).body.products.map((p) => p.name).sort();
		assert.deepEqual(await list("status=hidden"), ["Off"]);
		assert.deepEqual(await list("stock=low"), ["Serum", "Silk"], "Velvet has 10 units in total");
		assert.deepEqual(await list("sale=1"), ["Cream", "Silk"]);
		assert.deepEqual(await list("status=active&stock=out"), ["Cream"]);
		assert.equal((await list("status=bogus&stock=bogus")).length, 6, "unknown values are ignored");
	});

	test("old variant products get filter tags on startup", async () => {
		await models.Product.collection.updateOne({ _id: new mongoose.Types.ObjectId(ids.Velvet) }, { $unset: { "variants.$[].keys": "" } });
		assert.deepEqual(names(await get("o.shade=ruby")), ["Silk"].filter(() => false), "untagged product is invisible to filters");
		assert.equal(await backfillVariantKeys(), 1);
		assert.deepEqual(names(await get("o.shade=ruby")), ["Velvet"]);
	});
});
