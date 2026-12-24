import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
const { default: app } = await import("../src/app.js");
const { validateHome, starterHome, videoEmbed } = await import("../src/validators/home.js");
const { convertOldLayout, migrateHomeLayouts } = await import("../src/services/homeService.js");
const models = {
	User: (await import("../src/models/User.js")).User,
	Store: (await import("../src/models/Store.js")).Store,
	Plan: (await import("../src/models/Plan.js")).Plan,
	Category: (await import("../src/models/Category.js")).Category,
	Product: (await import("../src/models/Product.js")).Product,
	Order: (await import("../src/models/Order.js")).Order,
	BlogPost: (await import("../src/models/BlogPost.js")).BlogPost,
};
const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

describe("home layout rules (no database)", () => {
	test("missing settings get defaults; unknown fields are dropped", () => {
		const v = validateHome({ sections: [{ type: "product_collection", settings: { title: "Hot", hacker: 1 } }] });
		assert.ok(v.ok);
		const s = v.data.sections[0];
		assert.equal(s.settings.title, "Hot");
		assert.equal(s.settings.source, "newest");
		assert.equal(s.settings.limit, 8);
		assert.equal(s.settings.hacker, undefined);
		assert.match(s.id, /^[a-z0-9]{6,24}$/);
		assert.equal(s.enabled, true);
		assert.deepEqual(v.data.announcement, { enabled: false, messages: [] });
	});

	test("bad input is refused with a clear message", () => {
		const bad = [
			[{ sections: [{ type: "carousel" }] }, /unknown section type/],
			[{ sections: [{ type: "image_text", settings: { link: "javascript:alert(1)" } }] }, /Links must start/],
			[{ sections: [{ type: "image_text", settings: { image: "http://x.io/a.png" } }] }, /https/],
			[{ sections: [{ type: "rich_text", settings: { link: "//evil.com" } }] }, /Links must start/],
			[{ sections: [{ type: "product_collection", settings: { limit: 99 } }] }, /limit/],
			[{ sections: [{ type: "category_grid", settings: { categoryIds: ["nope"] } }] }, /Invalid id/],
			[{ sections: Array.from({ length: 21 }, () => ({ type: "rich_text" })) }, /up to 20/],
			[{ announcement: { enabled: true, messages: [{ text: "" }] }, sections: [] }, /Announcement/],
			[{ sections: "x" }, /must be a list/],
		];
		for (const [body, msg] of bad) {
			const v = validateHome(body);
			assert.equal(v.ok, false, JSON.stringify(body).slice(0, 80));
			assert.match(v.message, msg);
		}
	});

	test("store paths are turned into storefront links", async () => {
		const { storeHref } = await import("../src/services/homeService.js");
		assert.equal(storeHref("glow-1", "/products?sale=1"), "/glow-1/products?sale=1");
		assert.equal(storeHref("glow-1", "/"), "/glow-1");
		assert.equal(storeHref("glow-1", "/glow-1/blog"), "/glow-1/blog");
		assert.equal(storeHref("glow-1", "https://instagram.com/x"), "https://instagram.com/x");
		assert.equal(storeHref("glow-1", ""), "");
	});

	test("video links: only YouTube and Vimeo become embeds", () => {
		const yt = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ";
		assert.equal(videoEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")?.embedUrl, yt);
		assert.equal(videoEmbed("https://youtu.be/dQw4w9WgXcQ?si=abc")?.embedUrl, yt);
		assert.equal(videoEmbed("https://youtube.com/shorts/dQw4w9WgXcQ")?.embedUrl, yt);
		assert.equal(videoEmbed("https://vimeo.com/76979871")?.embedUrl, "https://player.vimeo.com/video/76979871");
		for (const bad of ["https://evil.com/watch?v=dQw4w9WgXcQ", "javascript:alert(1)", "https://youtube.com/watch?v=short", "", null]) {
			assert.equal(videoEmbed(bad), null, String(bad));
		}
		assert.match(validateHome({ sections: [{ type: "video", settings: { url: "https://evil.com/v" } }] }).message, /YouTube or Vimeo/);
	});

	test("new section types check their input", () => {
		const bad = [
			[{ type: "testimonials", settings: { items: [{ name: "", text: "Lovely" }] } }, /name is required/],
			[{ type: "faq", settings: { items: [{ question: "COD?", answer: "" }] } }, /Answer is required/],
			[{ type: "countdown", settings: { endsAt: "next friday" } }, /valid end date/],
			[{ type: "product_tabs", settings: { tabs: [] } }, /at least one tab/],
			[{ type: "promo_banners", settings: { items: [{ image: "http://x.io/a.png" }] } }, /https/],
			[{ type: "featured_product", settings: { productId: "nope" } }, /Invalid id/],
		];
		for (const [section, msg] of bad) {
			const v = validateHome({ sections: [section] });
			assert.equal(v.ok, false, section.type);
			assert.match(v.message, msg, section.type);
		}
		const ok = validateHome({ sections: [{ type: "countdown", settings: { endsAt: "2030-01-01T00:00:00+05:00" } }, { type: "testimonials" }] });
		assert.equal(ok.data.sections[0].settings.endsAt, "2029-12-31T19:00:00.000Z", "time is stored in UTC");
		assert.deepEqual(ok.data.sections[1].settings.items, [], "no made-up reviews by default");
	});

	test("duplicate section ids are renamed", () => {
		const v = validateHome({ sections: [{ id: "abcdef12", type: "rich_text" }, { id: "abcdef12", type: "rich_text" }] });
		assert.notEqual(v.data.sections[0].id, v.data.sections[1].id);
	});

	test("old layouts keep their look", () => {
		const home = convertOldLayout(
			[
				{ type: "categories", order: 1, title: "Shop", categoryIds: [], isActive: true },
				{ type: "banner", order: 0, bannerText: "Free delivery over Rs 3000", isActive: true },
				{ type: "products", order: 2 },
			],
			[{ image: "https://x.io/a.png", show: true }],
		);
		assert.deepEqual(home.announcement, { enabled: true, messages: [{ text: "Free delivery over Rs 3000", link: "" }] });
		assert.deepEqual(home.sections.map((s) => s.type), ["hero", "category_grid"]);
		assert.equal(home.sections[1].settings.showProducts, true);
		assert.equal(home.sections[1].settings.title, "Shop");
		// A store that never had sections gets the starter layout.
		assert.deepEqual(convertOldLayout([], []).sections.map((s) => s.type), starterHome().sections.map((s) => s.type));
	});
});

describe("home page draft, publish and storefront", { skip }, () => {
	let agent;
	let slug;
	let storeId;
	const ids = {};

	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all(Object.values(models).map((M) => M.init()));
		await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
		await models.Plan.create({ key: "free", name: "Free", limits: { maxProducts: 50 } });
		agent = request.agent(app);
		await agent.post("/api/auth/register").send({ name: "Seller", email: "home@x.io", password: "password123" });
		const st = (await agent.post("/api/stores").send({ name: "Home Glow" })).body.store;
		slug = st.slug;
		storeId = st.id ?? st._id;
		const face = (await agent.post("/api/categories").send({ name: "Face" })).body.category;
		const lips = (await agent.post("/api/categories").send({ name: "Lips" })).body.category;
		ids.face = face.id;
		ids.lips = lips.id;
		const add = async (body) => {
			const res = await agent.post("/api/products").send(body);
			assert.equal(res.status, 201, JSON.stringify(res.body));
			ids[body.name] = res.body.product.id;
		};
		await add({ name: "Serum", categoryId: face.id, price: 200000, stock: 5 });
		await add({ name: "Cream", categoryId: face.id, price: 100000, comparePrice: 150000, stock: 5 });
		await add({ name: "Gloss", categoryId: lips.id, price: 90000, stock: 5 });
	});
	after(async () => mongoose.disconnect());

	const publicHome = async () => (await request(app).get(`/api/public/stores/${slug}`)).body;

	test("a new store starts with a useful layout", async () => {
		const res = await agent.get("/api/storefront/home");
		assert.equal(res.status, 200);
		assert.equal(res.body.draft, null);
		assert.deepEqual(res.body.live.sections.map((s) => s.type), ["hero", "trust_badges", "category_grid", "product_collection", "image_text", "product_collection"]);
		// No banners yet, so the hero is left out on the storefront.
		const home = await publicHome();
		assert.deepEqual(home.sections.map((s) => s.type), ["trust_badges", "category_grid", "product_collection", "product_collection"], "empty hero and image_text are left out");
		assert.equal(home.announcement, null);
		assert.equal(home.banners, undefined, "banners now come inside the hero section");
	});

	test("a draft is private until it is published", async () => {
		const layout = {
			announcement: { enabled: true, messages: [{ text: "Eid sale is live", link: "/products?sale=1" }] },
			sections: [
				{ id: "sale0001", type: "product_collection", settings: { title: "On sale", source: "sale" } },
				{ id: "pick0001", type: "product_collection", settings: { title: "Picks", source: "manual", productIds: [ids.Gloss, ids.Serum] } },
				{ id: "cat00001", type: "product_collection", settings: { title: "Face", source: "category", categoryId: ids.face } },
				{ id: "off00001", type: "rich_text", enabled: false, settings: { title: "Hidden" } },
				{ id: "txt00001", type: "rich_text", settings: { title: "", text: "" } },
			],
		};
		const saved = await agent.put("/api/storefront/home/draft").send(layout);
		assert.equal(saved.status, 200, JSON.stringify(saved.body));

		// Shoppers still see the old layout.
		assert.equal((await publicHome()).announcement, null);

		// The seller's preview shows the draft.
		const preview = await agent.get("/api/storefront/home/preview");
		assert.equal(preview.status, 200);
		const byId = Object.fromEntries(preview.body.sections.map((s) => [s.id, s]));
		assert.deepEqual(byId.sale0001.products.map((p) => p.name), ["Cream"]);
		assert.equal(byId.sale0001.viewAllHref, `/${slug}/products?sale=1`);
		assert.deepEqual(byId.pick0001.products.map((p) => p.name), ["Gloss", "Serum"], "hand-picked order is kept");
		assert.deepEqual(byId.cat00001.products.map((p) => p.name).sort(), ["Cream", "Serum"]);
		assert.equal(byId.cat00001.viewAllHref, `/${slug}/categories/face`);
		assert.equal(byId.off00001, undefined, "hidden sections are not shown");
		assert.equal(byId.txt00001, undefined, "empty text sections are not shown");

		assert.equal((await request(app).get("/api/storefront/home/preview")).status, 401, "preview needs the seller login");

		const pub = await agent.post("/api/storefront/home/publish");
		assert.equal(pub.status, 200);
		const home = await publicHome();
		assert.deepEqual(home.announcement, { messages: [{ text: "Eid sale is live", link: `/${slug}/products?sale=1` }] }, "store paths get the store address");
		assert.deepEqual(home.sections.map((s) => s.id), ["sale0001", "pick0001", "cat00001"]);

		// The bar shows on other pages too.
		const products = await request(app).get(`/api/public/stores/${slug}/products`);
		assert.equal(products.body.announcement.messages[0].text, "Eid sale is live");
		assert.equal((await agent.post("/api/storefront/home/publish")).status, 400, "nothing left to publish");
	});

	test("discarding a draft keeps the live page", async () => {
		await agent.put("/api/storefront/home/draft").send({ sections: [] });
		assert.equal((await agent.get("/api/storefront/home")).body.draft.sections.length, 0);
		await agent.delete("/api/storefront/home/draft");
		const res = await agent.get("/api/storefront/home");
		assert.equal(res.body.draft, null);
		assert.equal(res.body.live.sections.length, 5);
	});

	test("best sellers come from real orders, topped up with new products", async () => {
		await models.Order.collection.insertOne({
			storeId: new mongoose.Types.ObjectId(String(storeId)),
			status: "delivered",
			items: [{ productId: new mongoose.Types.ObjectId(ids.Gloss), quantity: 3 }],
		});
		await agent.put("/api/storefront/home/draft").send({ sections: [{ type: "product_collection", settings: { source: "best_sellers", limit: 2 } }] });
		const preview = await agent.get("/api/storefront/home/preview");
		const names = preview.body.sections[0].products.map((p) => p.name);
		assert.equal(names[0], "Gloss");
		assert.equal(names.length, 2);
		await agent.delete("/api/storefront/home/draft");
	});

	test("new sections show real content and hide when empty", async () => {
		await models.BlogPost.create([
			{ storeId, title: "Old post", slug: "old", published: true, publishedAt: new Date("2026-01-01") },
			{ storeId, title: "Skincare 101", slug: "skincare-101", excerpt: "Start here", published: true, publishedAt: new Date("2026-06-01") },
			{ storeId, title: "Draft post", slug: "draft", published: false },
		]);
		const future = new Date(Date.now() + 86400000).toISOString();
		const past = new Date(Date.now() - 60000).toISOString();
		const sections = [
			{ id: "tabs0001", type: "product_tabs", settings: { tabs: [{ label: "New", source: "newest" }, { label: "Sale", source: "sale" }, { label: "Lips", source: "category", categoryId: ids.lips }, { label: "Empty", source: "category", categoryId: null }] } },
			{ id: "promo001", type: "promo_banners", settings: { items: [{ image: "https://x.io/a.png", title: "Lips", link: "/categories/lips" }, { image: "", title: "No image" }] } },
			{ id: "promo002", type: "promo_banners", settings: { items: [{ image: "" }] } },
			{ id: "count001", type: "countdown", settings: { endsAt: future } },
			{ id: "count002", type: "countdown", settings: { endsAt: past } },
			{ id: "count003", type: "countdown", settings: {} },
			{ id: "feat0001", type: "featured_product", settings: { productId: ids.Cream } },
			{ id: "feat0002", type: "featured_product", settings: {} },
			{ id: "revs0001", type: "testimonials", settings: { items: [{ name: "Ayesha", text: "Love it", rating: 4 }] } },
			{ id: "revs0002", type: "testimonials" },
			{ id: "faq00001", type: "faq", settings: { items: [{ question: "COD?", answer: "Yes" }] } },
			{ id: "faq00002", type: "faq" },
			{ id: "video001", type: "video", settings: { url: "https://youtu.be/dQw4w9WgXcQ" } },
			{ id: "video002", type: "video" },
			{ id: "blog0001", type: "blog_posts", settings: { limit: 2 } },
		];
		const saved = await agent.put("/api/storefront/home/draft").send({ sections });
		assert.equal(saved.status, 200, JSON.stringify(saved.body));
		const preview = (await agent.get("/api/storefront/home/preview")).body;
		const byId = Object.fromEntries(preview.sections.map((s) => [s.id, s]));
		assert.deepEqual(preview.sections.map((s) => s.id), ["tabs0001", "promo001", "count001", "feat0001", "revs0001", "faq00001", "video001", "blog0001"], "empty, ended or unset sections are left out");

		assert.deepEqual(byId.tabs0001.tabs.map((t) => t.label), ["New", "Sale", "Lips"], "a tab with no products is dropped");
		assert.deepEqual(byId.tabs0001.tabs[1].products.map((p) => p.name), ["Cream"]);
		assert.equal(byId.tabs0001.tabs[2].viewAllHref, `/${slug}/categories/lips`);
		assert.deepEqual(byId.promo001.settings.items.map((i) => i.link), [`/${slug}/categories/lips`], "image-less cards are dropped, links get the store address");
		assert.equal(byId.feat0001.product.name, "Cream");
		assert.equal(byId.feat0001.product.comparePrice, 150000);
		assert.equal(byId.video001.embedUrl, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
		assert.deepEqual(byId.blog0001.posts.map((p) => p.title), ["Skincare 101", "Old post"], "newest published posts only");

		// A hidden product is not featured.
		await models.Product.updateOne({ _id: ids.Cream }, { isActive: false });
		const again = (await agent.get("/api/storefront/home/preview")).body;
		assert.equal(again.sections.find((s) => s.id === "feat0001"), undefined);
		await models.Product.updateOne({ _id: ids.Cream }, { isActive: true });
		await agent.delete("/api/storefront/home/draft");
	});

	test("stores saved with the old sections are upgraded once at startup", async () => {
		await models.Store.collection.updateOne(
			{ slug },
			{
				$unset: { home: "" },
				$set: { sections: [{ type: "banner", bannerText: "Old strip", isActive: true, order: 0 }] },
			},
		);
		assert.equal(await migrateHomeLayouts(), 1);
		assert.equal(await migrateHomeLayouts(), 0, "runs only once");
		const raw = await models.Store.collection.findOne({ slug });
		assert.equal(raw.sections, undefined);
		assert.equal(raw.home.announcement.messages[0].text, "Old strip");
	});
});
