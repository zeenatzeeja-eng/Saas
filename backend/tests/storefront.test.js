import {
	describe,
	test,
	before,
	beforeEach,
	afterEach,
	after,
	mock,
} from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { Buffer } from "node:buffer";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
// Fake keys: tests must never reach the real Cloudinary account.
process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-key";
process.env.CLOUDINARY_API_SECRET = "test-secret";
const { default: app } = await import("../src/app.js");
const { default: cloudinary } = await import("../src/config/cloudinary.js");
const { User } = await import("../src/models/User.js");
const { Store } = await import("../src/models/Store.js");
const { Plan } = await import("../src/models/Plan.js");
const { Category } = await import("../src/models/Category.js");
const { Product } = await import("../src/models/Product.js");

const MONGODB_URI = process.env.MONGODB_URI;
const TEST_DB_NAME = "beauty-saas-test";
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

const PNG = { filename: "a.png", contentType: "image/png" };

async function sellerWithStore(email) {
	const agent = request.agent(app);
	await agent
		.post("/api/auth/register")
		.send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	return { agent, storeId: store.body.store.id, slug: store.body.store.slug };
}

const page = (over = {}) => ({
	title: "About us",
	slug: "about",
	content: "<p>Hello</p>",
	...over,
});

describe("storefront and appearance with database", { skip }, () => {
	let destroyed;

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
			Plan.deleteMany({}),
		]);
		await Plan.create({ key: "free", name: "Free", limits: { maxProducts: 20 } });
		destroyed = [];
		let n = 0;
		mock.method(cloudinary.uploader, "upload_stream", (options, callback) => ({
			end: () => {
				n += 1;
				const id = `${options.folder}/img${n}`;
				callback(null, {
					secure_url: `https://res.cloudinary.com/test-cloud/image/upload/v1/${id}.png`,
					public_id: id,
				});
			},
		}));
		mock.method(cloudinary.uploader, "destroy", async (id) => {
			destroyed.push(id);
			return { result: "ok" };
		});
	});

	afterEach(() => mock.restoreAll());
	after(async () => mongoose.disconnect());

	test("a menu item sent as { label, url } keeps its link on the storefront", async () => {
		const { agent, slug } = await sellerWithStore("m@example.com");
		const saved = await agent.put("/api/storefront/appearance").send({
			menus: { header: [{ label: "Sale", url: "/sale" }], footer: [] },
		});
		assert.equal(saved.status, 200, JSON.stringify(saved.body));
		assert.equal(saved.body.menus.header[0].targetType, "custom");

		const pub = await request(app).get(`/api/public/stores/${slug}`);
		assert.deepEqual(pub.body.menus.header, [{ label: "Sale", href: "/sale" }]);
	});

	test("menu items can link to a page, category or product", async () => {
		const { agent, slug } = await sellerWithStore("t@example.com");
		const res = await agent.put("/api/storefront/appearance").send({
			pages: [page()],
			menus: {
				header: [
					{ label: "About", targetType: "page", targetRef: "about" },
					{ label: "Serums", targetType: "category", targetRef: "serums" },
					{
						label: "Hero",
						targetType: "product",
						targetRef: "64b7f0c2a1b2c3d4e5f60718",
					},
				],
			},
		});
		assert.equal(res.status, 200, JSON.stringify(res.body));
		const pub = await request(app).get(`/api/public/stores/${slug}`);
		assert.deepEqual(
			pub.body.menus.header.map((m) => m.href),
			[
				`/${slug}/pages/about`,
				`/${slug}/categories/serums`,
				`/${slug}/products/64b7f0c2a1b2c3d4e5f60718`,
			],
		);
	});

	test("javascript: and protocol-relative links are refused with 400", async () => {
		const { agent } = await sellerWithStore("x@example.com");
		for (const body of [
			{ menus: { header: [{ label: "x", targetType: "custom", url: "javascript:alert(1)" }] } },
			{ menus: { header: [{ label: "x", url: "//evil.example" }] } },
			{ banners: [{ image: "https://res.cloudinary.com/a.png", link: "javascript:alert(1)" }] },
			{ banners: [{ image: "http://insecure.example/a.png" }] },
		]) {
			const res = await agent.put("/api/storefront/appearance").send(body);
			assert.equal(res.status, 400, JSON.stringify(body));
		}
	});

	test("bad pages are rejected with 400 instead of crashing", async () => {
		const { agent } = await sellerWithStore("p@example.com");
		const cases = [
			[page({ title: "" })],
			[page({ slug: "a/b c?" })],
			[page(), page({ title: "Again" })], // duplicate slug
			Array.from({ length: 31 }, (_, i) => page({ slug: `p-${i}` })),
		];
		for (const pages of cases) {
			const res = await agent.put("/api/storefront/appearance").send({ pages });
			assert.equal(res.status, 400, JSON.stringify(res.body));
			assert.ok(res.body.error.message);
		}
	});

	test("a home section with a non-string image is a 400, not a 500", async () => {
		const { agent } = await sellerWithStore("s@example.com");
		const res = await agent
			.put("/api/storefront/home/draft")
			.send({ sections: [{ type: "image_text", settings: { image: { $gt: "" } } }] });
		assert.equal(res.status, 400);
	});

	test("public product with an invalid id is a 404 and carries the store menus", async () => {
		const { agent, slug } = await sellerWithStore("pp@example.com");
		const bad = await request(app).get(`/api/public/stores/${slug}/products/not-an-id`);
		assert.equal(bad.status, 404);

		const cat = await agent.post("/api/categories").send({ name: "Face" });
		const prod = await agent
			.post("/api/products")
			.send({ name: "Serum", categoryId: cat.body.category.id, price: 1000 });
		await agent.put("/api/storefront/appearance").send({
			menus: { header: [{ label: "Home", url: `/${slug}` }] },
		});
		const ok = await request(app).get(
			`/api/public/stores/${slug}/products/${prod.body.product.id}`,
		);
		assert.equal(ok.status, 200);
		assert.deepEqual(ok.body.menus.header, [{ label: "Home", href: `/${slug}` }]);
	});

	test("removing a banner deletes its image, but never another store's image", async () => {
		const { agent, storeId } = await sellerWithStore("b@example.com");
		const up = await agent
			.post("/api/storefront/banner-image")
			.attach("image", Buffer.from("img"), PNG);
		assert.equal(up.status, 201);
		const foreign = "https://res.cloudinary.com/test-cloud/image/upload/v1/saas/otherstore/banners/x.png";

		await agent.put("/api/storefront/appearance").send({
			banners: [{ image: up.body.url }, { image: foreign }],
		});
		const res = await agent.put("/api/storefront/appearance").send({ banners: [] });
		assert.equal(res.status, 200);
		assert.deepEqual(destroyed, [`saas/${storeId}/banners/img1`]);
	});

	test("the product limit comes from the store's own plan", async () => {
		const { agent, storeId } = await sellerWithStore("plan@example.com");
		const pro = await Plan.create({ key: "pro", name: "Pro", limits: { maxProducts: 3 } });
		await Store.updateOne({ _id: storeId }, { planId: pro._id });
		await Plan.updateOne({ key: "free" }, { $set: { "limits.maxProducts": 1 } });

		const cat = await agent.post("/api/categories").send({ name: "Face" });
		const add = (name) =>
			agent.post("/api/products").send({ name, categoryId: cat.body.category.id, price: 1 });
		assert.equal((await add("One")).status, 201);
		assert.equal((await add("Two")).status, 201); // over Free's 1, under Pro's 3
		assert.equal((await add("Three")).status, 201);
		const fourth = await add("Four");
		assert.equal(fourth.status, 403);
		assert.match(fourth.body.error.message, /up to 3 products/);
	});

	test("product list supports paging, name search and stock filter", async () => {
		const { agent } = await sellerWithStore("list@example.com");
		await Plan.updateOne({ key: "free" }, { $set: { "limits.maxProducts": 100 } });
		const cat = await agent.post("/api/categories").send({ name: "Face" });
		for (let i = 0; i < 25; i++) {
			await agent.post("/api/products").send({
				name: i === 0 ? "Rose (Gold) Serum" : `Item ${i}`,
				categoryId: cat.body.category.id,
				price: 1,
				stock: i < 5 ? 0 : 3,
			});
		}
		const p2 = await agent.get("/api/products?page=2&limit=20");
		assert.equal(p2.body.products.length, 5);
		assert.equal(p2.body.total, 25);

		const search = await agent.get(`/api/products?q=${encodeURIComponent("(gold)")}`);
		assert.deepEqual(search.body.products.map((p) => p.name), ["Rose (Gold) Serum"]);

		const out = await agent.get("/api/products?stock=out&limit=50");
		assert.equal(out.body.total, 5);
	});

	test("category list includes each category's product count", async () => {
		const { agent } = await sellerWithStore("count@example.com");
		const face = await agent.post("/api/categories").send({ name: "Face" });
		const lips = await agent.post("/api/categories").send({ name: "Lips" });
		for (const name of ["A", "B"]) {
			await agent
				.post("/api/products")
				.send({ name: `Item ${name}`, categoryId: face.body.category.id, price: 1 });
		}
		const res = await agent.get("/api/categories");
		const byName = Object.fromEntries(
			res.body.categories.map((c) => [c.name, c.productCount]),
		);
		assert.deepEqual(byName, { Face: 2, Lips: 0 });
		assert.ok(lips.body.category.id);
	});

	test("theme: apply a preset, tweak its style in a draft, storefront receives it after publish", async () => {
		const { agent, slug } = await sellerWithStore("theme@example.com");
		const DEFAULT_STYLE = { fonts: "theme", corners: "theme", buttons: "theme", cards: "theme", header: "theme" };
		const initial = await agent.get("/api/storefront/theme");
		assert.deepEqual(initial.body.theme, { key: "blush", primaryColor: null, style: DEFAULT_STYLE });

		const saved = await agent.put("/api/storefront/theme").send({ key: "minimal" });
		assert.equal(saved.status, 200);
		assert.deepEqual(saved.body, { theme: { key: "minimal", primaryColor: null, style: DEFAULT_STYLE }, hasDraft: false });

		// Style tweaks go through the home draft.
		const home = (await agent.get("/api/storefront/home")).body.live;
		const style = { primaryColor: "#AA22CC", fonts: "modern", corners: "round", buttons: "outline", cards: "shadow", header: "minimal" };
		assert.equal((await agent.put("/api/storefront/home/draft").send({ ...home, style })).status, 200);
		assert.equal((await request(app).get(`/api/public/stores/${slug}`)).body.theme.primaryColor, null, "draft is private");
		await agent.post("/api/storefront/home/publish");
		const pub = await request(app).get(`/api/public/stores/${slug}`);
		assert.deepEqual(pub.body.theme, { key: "minimal", primaryColor: "#aa22cc", style: { fonts: "modern", corners: "round", buttons: "outline", cards: "shadow", header: "minimal" } });
		// Other pages get the same look.
		assert.equal((await request(app).get(`/api/public/stores/${slug}/products`)).body.theme.style.cards, "shadow");

		// Applying another theme resets the tweaks; "starter" puts its layout in a draft.
		const fresh = await agent.put("/api/storefront/theme").send({ key: "fresh", layout: "starter" });
		assert.deepEqual(fresh.body, { theme: { key: "fresh", primaryColor: null, style: DEFAULT_STYLE }, hasDraft: true });
		const after = (await agent.get("/api/storefront/home")).body;
		assert.equal(after.draft.sections[2].settings.title, "Deals", "Fresh starter layout");
		assert.notEqual(after.live.sections.length, 0, "live sections stay until publish");

		for (const bad of [{ key: "nope" }, {}]) {
			assert.equal((await agent.put("/api/storefront/theme").send(bad)).status, 400);
		}
		const badStyle = await agent.put("/api/storefront/home/draft").send({ sections: [], style: { primaryColor: "red" } });
		assert.equal(badStyle.status, 400);
	});

	test("a suspended store is locked out of every seller API", async () => {
		const { agent, storeId, slug } = await sellerWithStore("susp@example.com");
		await Store.updateOne({ _id: storeId }, { status: "suspended" });
		for (const path of [
			"/api/products",
			"/api/categories",
			"/api/dashboard/summary",
			"/api/storefront/appearance",
		]) {
			const res = await agent.get(path);
			assert.equal(res.status, 403, path);
			assert.equal(res.body.error.code, "STORE_SUSPENDED");
		}
		// The dashboard can still read the store to show the suspended screen.
		const me = await agent.get("/api/stores/me");
		assert.equal(me.body.store.status, "suspended");
		// And shoppers no longer see it.
		assert.equal((await request(app).get(`/api/public/stores/${slug}`)).status, 404);
	});

	test("prices above the maximum are refused", async () => {
		const { agent } = await sellerWithStore("price@example.com");
		const cat = await agent.post("/api/categories").send({ name: "Face" });
		const res = await agent
			.post("/api/products")
			.send({ name: "Huge", categoryId: cat.body.category.id, price: 1e20 });
		assert.equal(res.status, 400);
	});
});
