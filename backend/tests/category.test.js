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

// Read after the imports above, because importing env.js loads the .env file.
const MONGODB_URI = process.env.MONGODB_URI;
const TEST_DB_NAME = "beauty-saas-test";
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

const IMAGE = Buffer.from("fake-image-bytes");
const PNG = { filename: "a.png", contentType: "image/png" };

// A logged-in seller who already has a store.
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

describe("categories API with database", { skip }, () => {
	let uploads; // folders that images were uploaded to
	let destroyed; // public ids removed from Cloudinary
	let failUpload;

	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: TEST_DB_NAME });
		// These tests delete data, so stop unless we are on the test database.
		assert.equal(mongoose.connection.name, TEST_DB_NAME);
		await Promise.all([
			User.init(),
			Store.init(),
			Plan.init(),
			Category.init(),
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
		]);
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

	test("a seller creates a category and the slug comes from the name", async () => {
		const { agent, storeId } = await sellerWithStore("a@example.com");
		const res = await agent
			.post("/api/categories")
			.send({ name: "Face Care", sortOrder: 2 });
		assert.equal(res.status, 201);
		assert.equal(res.body.category.slug, "face-care");
		assert.equal(res.body.category.parentId, null);
		assert.equal(res.body.category.isActive, true);
		assert.equal(res.body.category.sortOrder, 2);
		const saved = await Category.findById(res.body.category.id);
		assert.equal(String(saved.storeId), storeId);
	});

	test("the same name in one store gets the next slug", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		await makeCategory(agent, { name: "Face Care" });
		const second = await makeCategory(agent, { name: "Face Care" });
		assert.equal(second.slug, "face-care-2");
	});

	test("the client cannot choose storeId or slug", async () => {
		const other = await sellerWithStore("other@example.com");
		const { agent, storeId } = await sellerWithStore("a@example.com");
		const res = await agent.post("/api/categories").send({
			name: "Face Care",
			storeId: other.storeId,
			slug: "hacked",
		});
		assert.equal(res.status, 201);
		assert.equal(res.body.category.slug, "face-care");
		const saved = await Category.findById(res.body.category.id);
		assert.equal(String(saved.storeId), storeId);
	});

	test("an image is uploaded to the store folder and the public id stays hidden", async () => {
		const { agent, storeId } = await sellerWithStore("a@example.com");
		const res = await agent
			.post("/api/categories")
			.field("name", "Face Care")
			.attach("image", IMAGE, PNG);
		assert.equal(res.status, 201, JSON.stringify(res.body));
		assert.match(res.body.category.image, /^https:\/\/res\.cloudinary\.com\//);
		assert.equal(res.body.category.imagePublicId, undefined);
		assert.deepEqual(uploads, [`saas/${storeId}/categories`]);
		const saved = await Category.findById(res.body.category.id);
		assert.ok(saved.imagePublicId);
	});

	test("a file that is not an image returns 400", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const res = await agent
			.post("/api/categories")
			.field("name", "Face Care")
			.attach("image", Buffer.from("hello"), {
				filename: "a.txt",
				contentType: "text/plain",
			});
		assert.equal(res.status, 400);
		assert.equal(uploads.length, 0);
		assert.equal(await Category.countDocuments({}), 0);
	});

	test("an image bigger than 2 MB returns 400", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const res = await agent
			.post("/api/categories")
			.field("name", "Face Care")
			.attach("image", Buffer.alloc(2 * 1024 * 1024 + 1), PNG);
		assert.equal(res.status, 400);
		assert.equal(uploads.length, 0);
	});

	test("a failed Cloudinary upload returns 502 and saves nothing", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		failUpload = true;
		const res = await agent
			.post("/api/categories")
			.field("name", "Face Care")
			.attach("image", IMAGE, PNG);
		assert.equal(res.status, 502);
		assert.equal(await Category.countDocuments({}), 0);
	});

	test("a subcategory shows up under its parent in the list", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const parent = await makeCategory(agent, { name: "Face" });
		await makeCategory(agent, { name: "Cleanser", parentId: parent.id });
		const res = await agent.get("/api/categories");
		assert.equal(res.status, 200);
		assert.equal(res.body.categories.length, 1);
		assert.equal(res.body.categories[0].children.length, 1);
		assert.equal(res.body.categories[0].children[0].name, "Cleanser");
	});

	test("a parent from another store is rejected", async () => {
		const other = await sellerWithStore("other@example.com");
		const { agent } = await sellerWithStore("a@example.com");
		const foreign = await makeCategory(other.agent, { name: "Hair" });
		const res = await agent
			.post("/api/categories")
			.send({ name: "Shampoo", parentId: foreign.id });
		assert.equal(res.status, 400);
	});

	test("categories can only be two levels deep", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const top = await makeCategory(agent, { name: "Face" });
		const child = await makeCategory(agent, {
			name: "Cleanser",
			parentId: top.id,
		});
		const res = await agent
			.post("/api/categories")
			.send({ name: "Gel", parentId: child.id });
		assert.equal(res.status, 400);
	});

	test("changing the name keeps the slug", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const created = await makeCategory(agent, { name: "Face Care" });
		const res = await agent
			.patch(`/api/categories/${created.id}`)
			.send({ name: "Skin Care" });
		assert.equal(res.status, 200);
		assert.equal(res.body.category.name, "Skin Care");
		assert.equal(res.body.category.slug, "face-care");
	});

	test("a new image replaces the old one and the old one is removed", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const created = await agent
			.post("/api/categories")
			.field("name", "Face Care")
			.attach("image", IMAGE, PNG);
		const id = created.body.category.id;
		const before = await Category.findById(id);

		const res = await agent
			.patch(`/api/categories/${id}`)
			.attach("image", IMAGE, PNG);
		assert.equal(res.status, 200);
		assert.notEqual(res.body.category.image, created.body.category.image);
		assert.deepEqual(destroyed, [before.imagePublicId]);
	});

	test("removeImage clears the image and deletes it from Cloudinary", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const created = await agent
			.post("/api/categories")
			.field("name", "Face Care")
			.attach("image", IMAGE, PNG);
		const id = created.body.category.id;
		const before = await Category.findById(id);

		const res = await agent
			.patch(`/api/categories/${id}`)
			.send({ removeImage: true });
		assert.equal(res.status, 200);
		assert.equal(res.body.category.image, null);
		assert.deepEqual(destroyed, [before.imagePublicId]);
	});

	test("an update with nothing to change returns 400", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const created = await makeCategory(agent, { name: "Face Care" });
		const res = await agent.patch(`/api/categories/${created.id}`).send({});
		assert.equal(res.status, 400);
	});

	test("a category cannot be its own parent", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const created = await makeCategory(agent, { name: "Face Care" });
		const res = await agent
			.patch(`/api/categories/${created.id}`)
			.send({ parentId: created.id });
		assert.equal(res.status, 400);
		assert.match(res.body.error.message, /own parent/);
	});

	test("a category with subcategories cannot be moved under another", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const face = await makeCategory(agent, { name: "Face" });
		await makeCategory(agent, { name: "Cleanser", parentId: face.id });
		const hair = await makeCategory(agent, { name: "Hair" });
		const res = await agent
			.patch(`/api/categories/${face.id}`)
			.send({ parentId: hair.id });
		assert.equal(res.status, 400);
		assert.match(res.body.error.message, /subcategories/);
	});

	test("delete is blocked while a category has subcategories", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const face = await makeCategory(agent, { name: "Face" });
		await makeCategory(agent, { name: "Cleanser", parentId: face.id });
		const res = await agent.delete(`/api/categories/${face.id}`);
		assert.equal(res.status, 409);
		assert.equal(await Category.countDocuments({}), 2);
	});

	test("deleting a category also removes its image", async () => {
		const { agent } = await sellerWithStore("a@example.com");
		const created = await agent
			.post("/api/categories")
			.field("name", "Face Care")
			.attach("image", IMAGE, PNG);
		const id = created.body.category.id;
		const before = await Category.findById(id);

		const res = await agent.delete(`/api/categories/${id}`);
		assert.equal(res.status, 204);
		assert.equal(await Category.countDocuments({}), 0);
		assert.deepEqual(destroyed, [before.imagePublicId]);
	});

	test("a seller cannot read, change or delete another store's category", async () => {
		const a = await sellerWithStore("a@example.com");
		const b = await sellerWithStore("b@example.com");
		const mine = await makeCategory(a.agent, { name: "Face Care" });

		const got = await b.agent.get(`/api/categories/${mine.id}`);
		const patched = await b.agent
			.patch(`/api/categories/${mine.id}`)
			.send({ name: "Hacked" });
		const deleted = await b.agent.delete(`/api/categories/${mine.id}`);
		assert.deepEqual(
			[got.status, patched.status, deleted.status],
			[404, 404, 404],
		);

		const list = await b.agent.get("/api/categories");
		assert.deepEqual(list.body.categories, []);
		const saved = await Category.findById(mine.id);
		assert.equal(saved.name, "Face Care");
	});

	test("a seller without a store gets 409", async () => {
		const agent = request.agent(app);
		await agent.post("/api/auth/register").send({
			name: "Seller",
			email: "a@example.com",
			password: "password123",
		});
		const res = await agent.post("/api/categories").send({ name: "Face" });
		assert.equal(res.status, 409);
	});

	test("without a cookie the routes return 401", async () => {
		const res = await request(app).get("/api/categories");
		assert.equal(res.status, 401);
	});

	test("a super admin cannot use the category routes", async () => {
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
		const res = await agent.get("/api/categories");
		assert.equal(res.status, 403);
	});
});
