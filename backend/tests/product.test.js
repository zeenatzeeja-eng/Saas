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
import bcrypt from "bcryptjs";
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

const IMAGE = Buffer.from("fake-image-bytes");
const PNG = { filename: "a.png", contentType: "image/png" };

async function sellerWithStore(email) {
	const agent = request.agent(app);
	const registered = await agent
		.post("/api/auth/register")
		.send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	return {
		agent,
		userId: registered.body.user.id,
		storeId: store.body.store.id,
	};
}

async function makeCategory(agent, body) {
	const res = await agent.post("/api/categories").send(body);
	assert.equal(res.status, 201);
	return res.body.category;
}

async function makeProduct(agent, categoryId, body = {}) {
	const res = await agent.post("/api/products").send({
		name: "Lipstick",
		categoryId,
		price: 150000,
		stock: 40,
		...body,
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.product;
}

describe("products API with database", { skip }, () => {
	let uploads;
	let destroyed;
	let failUpload;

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
		await Plan.updateOne(
			{ key: "free" },
			{ $set: { name: "Free", limits: { maxProducts: 20 } } },
			{ upsert: true },
		);
	});

	beforeEach(async () => {
		await Promise.all([
			User.deleteMany({}),
			Store.deleteMany({}),
			Category.deleteMany({}),
			Product.deleteMany({}),
		]);
		await Plan.updateOne(
			{ key: "free" },
			{ $set: { limits: { maxProducts: 20 } } },
		);
		uploads = [];
		destroyed = [];
		failUpload = false;
		mock.method(cloudinary.uploader, "upload_stream", (options, callback) => ({
			end: () => {
				if (failUpload) return callback(new Error("cloudinary is down"));
				const id = `${options.folder}/img${uploads.length + 1}`;
				uploads.push(options.folder);
				callback(null, {
					secure_url: `https://res.cloudinary.com/test/${id}.png`,
					public_id: id,
				});
			},
		}));
		mock.method(cloudinary.uploader, "destroy", async (id) => {
			destroyed.push(id);
			return { result: "ok" };
		});
	});

	afterEach(() => {
		mock.restoreAll();
	});

	after(async () => {
		await mongoose.disconnect();
	});

	test("a seller creates a product with price in paisa and the slug from the name", async () => {
		const { agent, storeId } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const res = await agent.post("/api/products").send({
			name: "Red Lipstick",
			categoryId: cat.id,
			price: 150000,
			stock: 40,
		});
		assert.equal(res.status, 201, JSON.stringify(res.body));
		assert.equal(res.body.product.slug, "red-lipstick");
		assert.equal(res.body.product.price, 150000);
		assert.equal(res.body.product.stock, 40);
		assert.equal(res.body.product.isActive, true);
		assert.deepEqual(res.body.product.images, []);
		const saved = await Product.findById(res.body.product.id);
		assert.equal(String(saved.storeId), storeId);
	});

	test("the same name in one store gets the next slug", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		await makeProduct(agent, cat.id, { name: "Lipstick" });
		const second = await makeProduct(agent, cat.id, { name: "Lipstick" });
		assert.equal(second.slug, "lipstick-2");
	});

	test("the client cannot choose storeId or slug", async () => {
		const other = await sellerWithStore("other@example.com");
		const { agent, storeId } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const res = await agent.post("/api/products").send({
			name: "Lipstick",
			categoryId: cat.id,
			price: 150000,
			storeId: other.storeId,
			slug: "hacked",
		});
		assert.equal(res.status, 201);
		assert.equal(res.body.product.slug, "lipstick");
		const saved = await Product.findById(res.body.product.id);
		assert.equal(String(saved.storeId), storeId);
	});

	test("price must be a whole number of paisa, 0 or more", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const decimal = await agent.post("/api/products").send({
			name: "Lipstick",
			categoryId: cat.id,
			price: 1.5,
		});
		const negative = await agent.post("/api/products").send({
			name: "Lipstick",
			categoryId: cat.id,
			price: -100,
		});
		assert.equal(decimal.status, 400);
		assert.equal(negative.status, 400);
		assert.equal(await Product.countDocuments({}), 0);
	});

	test("stock must be a whole number, 0 or more", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const res = await agent.post("/api/products").send({
			name: "Lipstick",
			categoryId: cat.id,
			price: 150000,
			stock: -1,
		});
		assert.equal(res.status, 400);
	});

	test("a category from another store is rejected", async () => {
		const other = await sellerWithStore("other@example.com");
		const { agent } = await sellerWithStore("a@example.com");
		const foreign = await makeCategory(other.agent, { name: "Hair" });
		const res = await agent.post("/api/products").send({
			name: "Shampoo",
			categoryId: foreign.id,
			price: 150000,
		});
		assert.equal(res.status, 400);
		assert.equal(await Product.countDocuments({}), 0);
	});

	test("a product without a category is rejected", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const res = await agent.post("/api/products").send({
			name: "Lipstick",
			price: 150000,
		});
		assert.equal(res.status, 400);
	});

	test("images are uploaded to the store products folder and the public id stays hidden", async () => {
		const { agent, storeId } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const res = await agent
			.post("/api/products")
			.field("name", "Lipstick")
			.field("categoryId", cat.id)
			.field("price", "150000")
			.field("stock", "40")
			.attach("images", IMAGE, PNG)
			.attach("images", IMAGE, PNG);
		assert.equal(res.status, 201, JSON.stringify(res.body));
		assert.equal(res.body.product.images.length, 2);
		assert.match(
			res.body.product.images[0].url,
			/^https:\/\/res\.cloudinary\.com\//,
		);
		assert.equal(res.body.product.images[0].publicId, undefined);
		assert.deepEqual(uploads, [
			`saas/${storeId}/products`,
			`saas/${storeId}/products`,
		]);
	});

	test("more than 3 images returns 400 and uploads nothing", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const res = await agent
			.post("/api/products")
			.field("name", "Lipstick")
			.field("categoryId", cat.id)
			.field("price", "150000")
			.attach("images", IMAGE, PNG)
			.attach("images", IMAGE, PNG)
			.attach("images", IMAGE, PNG)
			.attach("images", IMAGE, PNG);
		assert.equal(res.status, 400);
		assert.equal(uploads.length, 0);
		assert.equal(await Product.countDocuments({}), 0);
	});

	test("a file that is not an image returns 400", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const res = await agent
			.post("/api/products")
			.field("name", "Lipstick")
			.field("categoryId", cat.id)
			.field("price", "150000")
			.attach("images", Buffer.from("hello"), {
				filename: "a.txt",
				contentType: "text/plain",
			});
		assert.equal(res.status, 400);
		assert.equal(uploads.length, 0);
	});

	test("an image bigger than 2 MB returns 400", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const res = await agent
			.post("/api/products")
			.field("name", "Lipstick")
			.field("categoryId", cat.id)
			.field("price", "150000")
			.attach("images", Buffer.alloc(2 * 1024 * 1024 + 1), PNG);
		assert.equal(res.status, 400);
		assert.equal(uploads.length, 0);
	});

	test("a failed Cloudinary upload returns 502 and saves nothing", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		failUpload = true;
		const res = await agent
			.post("/api/products")
			.field("name", "Lipstick")
			.field("categoryId", cat.id)
			.field("price", "150000")
			.attach("images", IMAGE, PNG);
		assert.equal(res.status, 502);
		assert.equal(await Product.countDocuments({}), 0);
	});

	test("the free plan allows 20 products; the 21st returns 403", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		await Plan.updateOne(
			{ key: "free" },
			{ $set: { "limits.maxProducts": 2 } },
		);
		try {
			await makeProduct(agent, cat.id, { name: "One" });
			await makeProduct(agent, cat.id, { name: "Two" });
			const res = await agent.post("/api/products").send({
				name: "Three",
				categoryId: cat.id,
				price: 150000,
			});
			assert.equal(res.status, 403);
			assert.equal(await Product.countDocuments({}), 2);
		} finally {
			await Plan.updateOne(
				{ key: "free" },
				{ $set: { "limits.maxProducts": 20 } },
			);
		}
	});

	test("list returns only this store's products and can filter by category", async () => {
		const other = await sellerWithStore("other@example.com");
		const { agent } = await sellerWithStore("a@example.com");
		const makeup = await makeCategory(agent, { name: "Makeup" });
		const care = await makeCategory(agent, { name: "Face Care" });
		await makeProduct(agent, makeup.id, { name: "Lipstick" });
		await makeProduct(agent, care.id, { name: "Cleanser" });
		const otherCat = await makeCategory(other.agent, { name: "Hair" });
		await makeProduct(other.agent, otherCat.id, { name: "Shampoo" });

		const all = await agent.get("/api/products");
		assert.equal(all.status, 200);
		assert.equal(all.body.products.length, 2);

		const filtered = await agent.get(`/api/products?categoryId=${makeup.id}`);
		assert.equal(filtered.body.products.length, 1);
		assert.equal(filtered.body.products[0].name, "Lipstick");
	});

	test("a seller cannot read, change or delete another store's product", async () => {
		const a = await sellerWithStore("a@example.com");
		const b = await sellerWithStore("b@example.com");
		const cat = await makeCategory(a.agent, { name: "Makeup" });
		const mine = await makeProduct(a.agent, cat.id);

		const got = await b.agent.get(`/api/products/${mine.id}`);
		const patched = await b.agent
			.patch(`/api/products/${mine.id}`)
			.send({ name: "Hacked" });
		const deleted = await b.agent.delete(`/api/products/${mine.id}`);
		assert.deepEqual(
			[got.status, patched.status, deleted.status],
			[404, 404, 404],
		);
		const saved = await Product.findById(mine.id);
		assert.equal(saved.name, "Lipstick");
	});

	test("patch changes price and active status", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const created = await makeProduct(agent, cat.id);
		const res = await agent
			.patch(`/api/products/${created.id}`)
			.send({ price: 99900, isActive: false });
		assert.equal(res.status, 200);
		assert.equal(res.body.product.price, 99900);
		assert.equal(res.body.product.isActive, false);
	});

	test("patch with an invalid price returns 400", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const created = await makeProduct(agent, cat.id);
		const res = await agent
			.patch(`/api/products/${created.id}`)
			.send({ price: 12.5 });
		assert.equal(res.status, 400);
	});

	test("adding images on edit respects the 3 image limit", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const created = await agent
			.post("/api/products")
			.field("name", "Lipstick")
			.field("categoryId", cat.id)
			.field("price", "150000")
			.attach("images", IMAGE, PNG)
			.attach("images", IMAGE, PNG);
		const id = created.body.product.id;

		const res = await agent
			.patch(`/api/products/${id}`)
			.attach("images", IMAGE, PNG)
			.attach("images", IMAGE, PNG);
		assert.equal(res.status, 400);
		const saved = await Product.findById(id);
		assert.equal(saved.images.length, 2);
	});

	test("removeImages deletes the chosen images from Cloudinary and keeps the rest", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const created = await agent
			.post("/api/products")
			.field("name", "Lipstick")
			.field("categoryId", cat.id)
			.field("price", "150000")
			.attach("images", IMAGE, PNG)
			.attach("images", IMAGE, PNG);
		const id = created.body.product.id;
		const before = await Product.findById(id);
		const removeUrl = before.images[0].url;

		const res = await agent
			.patch(`/api/products/${id}`)
			.field("removeImages", JSON.stringify([removeUrl]))
			.attach("images", IMAGE, PNG);
		assert.equal(res.status, 200, JSON.stringify(res.body));
		assert.equal(res.body.product.images.length, 2);
		assert.ok(!res.body.product.images.some((i) => i.url === removeUrl));
		assert.deepEqual(destroyed, [before.images[0].publicId]);
	});

	test("delete removes the product and all its images from Cloudinary", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const created = await agent
			.post("/api/products")
			.field("name", "Lipstick")
			.field("categoryId", cat.id)
			.field("price", "150000")
			.attach("images", IMAGE, PNG)
			.attach("images", IMAGE, PNG);
		const id = created.body.product.id;
		const before = await Product.findById(id);

		const res = await agent.delete(`/api/products/${id}`);
		assert.equal(res.status, 204);
		assert.equal(await Product.countDocuments({}), 0);
		assert.deepEqual(
			destroyed.sort(),
			before.images.map((i) => i.publicId).sort(),
		);
	});

	test("a category with products cannot be deleted", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		await makeProduct(agent, cat.id);
		const res = await agent.delete(`/api/categories/${cat.id}`);
		assert.equal(res.status, 409);
		assert.equal(await Category.countDocuments({}), 1);
	});

	test("without a cookie the product routes return 401", async () => {
		const res = await request(app).get("/api/products");
		assert.equal(res.status, 401);
	});

	test("a super admin cannot use the product routes", async () => {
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
		const res = await agent.get("/api/products");
		assert.equal(res.status, 403);
	});

	test("sku is saved in uppercase and compare price in paisa", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const res = await agent.post("/api/products").send({
			name: "Lipstick",
			categoryId: cat.id,
			price: 150000,
			sku: "edu-101",
			comparePrice: 250000,
		});
		assert.equal(res.status, 201, JSON.stringify(res.body));
		assert.equal(res.body.product.sku, "EDU-101");
		assert.equal(res.body.product.comparePrice, 250000);
	});

	test("an invalid sku returns 400", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const res = await agent.post("/api/products").send({
			name: "Lipstick",
			categoryId: cat.id,
			price: 150000,
			sku: "ab cd!",
		});
		assert.equal(res.status, 400);
	});

	test("the same sku in one store returns 409, but another store can use it", async () => {
		const other = await sellerWithStore("other@example.com");
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const otherCat = await makeCategory(other.agent, { name: "Makeup" });
		await makeProduct(agent, cat.id, { name: "One", sku: "EDU-101" });
		const dup = await agent.post("/api/products").send({
			name: "Two",
			categoryId: cat.id,
			price: 150000,
			sku: "edu-101",
		});
		assert.equal(dup.status, 409);
		const elsewhere = await other.agent.post("/api/products").send({
			name: "Two",
			categoryId: otherCat.id,
			price: 150000,
			sku: "EDU-101",
		});
		assert.equal(elsewhere.status, 201);
	});

	test("compare price must be higher than the price", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const res = await agent.post("/api/products").send({
			name: "Lipstick",
			categoryId: cat.id,
			price: 150000,
			comparePrice: 150000,
		});
		assert.equal(res.status, 400);

		const created = await makeProduct(agent, cat.id);
		const patched = await agent
			.patch(`/api/products/${created.id}`)
			.send({ comparePrice: 100000 });
		assert.equal(patched.status, 400);
	});

	test("patch can clear the compare price with null", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const created = await makeProduct(agent, cat.id, { comparePrice: 250000 });
		const res = await agent
			.patch(`/api/products/${created.id}`)
			.send({ comparePrice: null });
		assert.equal(res.status, 200);
		assert.equal(res.body.product.comparePrice, null);
	});

	test("description keeps allowed HTML and removes scripts", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const cat = await makeCategory(agent, { name: "Makeup" });
		const res = await agent.post("/api/products").send({
			name: "Lipstick",
			categoryId: cat.id,
			price: 150000,
			description:
				"<p>Nice <strong>lipstick</strong></p><script>alert(1)</script>",
		});
		assert.equal(res.status, 201, JSON.stringify(res.body));
		assert.equal(
			res.body.product.description,
			"<p>Nice <strong>lipstick</strong></p>",
		);
	});
});
