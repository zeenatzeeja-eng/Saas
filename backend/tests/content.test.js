import { describe, test, before, beforeEach, afterEach, after, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { Buffer } from "node:buffer";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-key";
process.env.CLOUDINARY_API_SECRET = "test-secret";
const { default: app } = await import("../src/app.js");
const { default: cloudinary } = await import("../src/config/cloudinary.js");
const models = {
	User: (await import("../src/models/User.js")).User,
	Store: (await import("../src/models/Store.js")).Store,
	Plan: (await import("../src/models/Plan.js")).Plan,
	Category: (await import("../src/models/Category.js")).Category,
	Product: (await import("../src/models/Product.js")).Product,
	BlogPost: (await import("../src/models/BlogPost.js")).BlogPost,
	Media: (await import("../src/models/Media.js")).Media,
};
const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

async function seller(email) {
	const agent = request.agent(app);
	await agent.post("/api/auth/register").send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	return { agent, slug: store.body.store.slug, storeId: store.body.store.id };
}

describe("blog, media library and bulk import", { skip }, () => {
	let destroyed;
	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all(Object.values(models).map((M) => M.init()));
	});
	beforeEach(async () => {
		await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
		await models.Plan.create({ key: "free", name: "Free", limits: { maxProducts: 5 } });
		destroyed = [];
		let n = 0;
		mock.method(cloudinary.uploader, "upload_stream", (options, cb) => ({
			end: () => {
				n += 1;
				cb(null, { secure_url: `https://res.cloudinary.com/t/${options.folder}/m${n}.png`, public_id: `${options.folder}/m${n}` });
			},
		}));
		mock.method(cloudinary.uploader, "destroy", async (id) => (destroyed.push(id), { result: "ok" }));
	});
	afterEach(() => mock.restoreAll());
	after(async () => mongoose.disconnect());

	test("blog: drafts are private, published posts are public, HTML is cleaned", async () => {
		const { agent, slug } = await seller("b1@x.io");
		const draft = await agent.post("/api/content/blog").send({
			title: "5 Skincare Tips",
			content: '<p>Hi</p><script>alert(1)</script><img src="https://res.cloudinary.com/x.png" onerror="x"><img src="http://insecure/x.png">',
		});
		assert.equal(draft.status, 201, JSON.stringify(draft.body));
		assert.equal(draft.body.post.slug, "5-skincare-tips");
		assert.equal(draft.body.post.content, '<p>Hi</p><img src="https://res.cloudinary.com/x.png" /><img />');
		assert.equal((await request(app).get(`/api/public/stores/${slug}/blog`)).body.total, 0);
		assert.equal((await request(app).get(`/api/public/stores/${slug}/blog/5-skincare-tips`)).status, 404);

		const live = await agent.put(`/api/content/blog/${draft.body.post.id}`).send({ title: "5 Skincare Tips", content: "<p>Hi</p>", published: true });
		assert.ok(live.body.post.publishedAt);
		const list = await request(app).get(`/api/public/stores/${slug}/blog`);
		assert.equal(list.body.total, 1);
		assert.equal(list.body.posts[0].content, undefined, "list has no full content");
		assert.equal((await request(app).get(`/api/public/stores/${slug}/blog/5-skincare-tips`)).body.post.title, "5 Skincare Tips");

		assert.equal((await agent.post("/api/content/blog").send({ title: "5 Skincare Tips" })).status, 409, "URL taken");
		assert.equal((await agent.post("/api/content/blog").send({ title: "Cover", coverImage: "http://x.png" })).status, 400);
	});

	test("media library: upload, list, delete removes from Cloudinary; other stores cannot touch it", async () => {
		const a = await seller("m1@x.io");
		const b = await seller("m2@x.io");
		const up = await a.agent.post("/api/content/media").attach("image", Buffer.from("img"), { filename: "lip.png", contentType: "image/png" });
		assert.equal(up.status, 201);
		assert.equal(up.body.media.name, "lip.png");
		assert.equal(up.body.media.publicId, undefined, "Cloudinary id stays private");
		assert.equal((await a.agent.get("/api/content/media")).body.total, 1);
		assert.equal((await b.agent.get("/api/content/media")).body.total, 0);
		assert.equal((await b.agent.delete(`/api/content/media/${up.body.media.id}`)).status, 404);
		assert.equal((await a.agent.delete(`/api/content/media/${up.body.media.id}`)).status, 204);
		assert.deepEqual(destroyed, [`saas/${a.storeId}/media/m1`]);
	});

	test("bulk import: good rows are created, bad rows reported, categories made, plan limit respected", async () => {
		const { agent } = await seller("bulk@x.io");
		const rows = [
			{ name: "Rose Serum", category: "Skincare", price: "1,499", comparePrice: "1999", sku: "rs-1", stock: "10" },
			{ name: "X", category: "Skincare", price: "100" },
			{ name: "Lip Oil", category: "skincare", price: "abc" },
			{ name: "Clay Mask", category: "", price: "800" },
			{ name: "Velvet Lipstick", category: "Makeup", price: "1200", stock: "3", active: "false" },
			{ name: "Toner", category: "Skincare", price: "700" },
			{ name: "Cream", category: "Skincare", price: "900" },
			{ name: "Gel", category: "Skincare", price: "500" },
			{ name: "Balm", category: "Skincare", price: "300" },
		];
		const res = await agent.post("/api/content/products/import").send({ rows });
		assert.equal(res.status, 200);
		assert.deepEqual(res.body.created.map((c) => c.name), ["Rose Serum", "Velvet Lipstick", "Toner", "Cream", "Gel"]);
		assert.deepEqual(
			res.body.errors.map((e) => e.line),
			[3, 4, 5, 10],
			"line numbers match the spreadsheet (header is line 1)",
		);
		assert.match(res.body.errors.at(-1).message, /plan allows up to 5/);
		const serum = await models.Product.findOne({ name: "Rose Serum" });
		assert.deepEqual([serum.price, serum.comparePrice, serum.sku, serum.stock], [149900, 199900, "RS-1", 10]);
		assert.equal((await models.Product.findOne({ name: "Velvet Lipstick" })).isActive, false);
		assert.deepEqual((await models.Category.find().sort({ name: 1 })).map((c) => c.name), ["Makeup", "Skincare"]);
	});
});
