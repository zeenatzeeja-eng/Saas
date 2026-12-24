import { describe, test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { setTimeout as sleep } from "node:timers/promises";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
process.env.CLIENT_URL = "http://dash.test";
process.env.STOREFRONT_URL = "http://shop.test";
const { default: app } = await import("../src/app.js");
const { setEmailSender } = await import("../src/services/emailService.js");
const { User } = await import("../src/models/User.js");
const { Store } = await import("../src/models/Store.js");
const { Plan } = await import("../src/models/Plan.js");

const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

const tokenFrom = (email) => /token=([a-f0-9]{64})/.exec(email.text)[1];

describe("forgot and reset password", { skip }, () => {
	let outbox;

	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all([User.init(), Store.init(), Plan.init()]);
	});
	beforeEach(async () => {
		await Promise.all([User.deleteMany({}), Store.deleteMany({}), Plan.deleteMany({})]);
		await Plan.create({ key: "free", name: "Free", limits: { maxProducts: 20 } });
		outbox = [];
		setEmailSender(async (m) => outbox.push(m));
	});
	after(async () => {
		setEmailSender(null);
		await mongoose.disconnect();
	});

	async function seller(email) {
		const agent = request.agent(app);
		await agent.post("/api/auth/register").send({ name: "Ayesha", email, password: "password123" });
		return agent;
	}

	test("seller: same answer for unknown emails, link emailed for real ones", async () => {
		await seller("s@x.io");
		const unknown = await request(app).post("/api/auth/forgot-password").send({ email: "nobody@x.io" });
		const known = await request(app).post("/api/auth/forgot-password").send({ email: "S@x.io" });
		assert.equal(unknown.status, 200);
		assert.equal(known.body.message, unknown.body.message, "response does not reveal accounts");
		assert.equal(outbox.length, 1);
		assert.equal(outbox[0].to, "s@x.io");
		assert.match(outbox[0].text, /^Reset your password/);
		assert.match(outbox[0].text, /http:\/\/dash\.test\/reset-password\?token=[a-f0-9]{64}/);
		assert.match(outbox[0].html, /Choose a new password/);

		const stored = await User.findOne({ email: "s@x.io" }).select("+resetTokenHash");
		assert.notEqual(stored.resetTokenHash, tokenFrom(outbox[0]), "only a hash is stored");
	});

	test("seller: reset works once, old password and old sessions stop working", async () => {
		const agent = await seller("s@x.io");
		assert.equal((await agent.get("/api/auth/me")).status, 200);
		await request(app).post("/api/auth/forgot-password").send({ email: "s@x.io" });
		const token = tokenFrom(outbox[0]);

		await sleep(1100); // the old session must be from an earlier second
		const short = await request(app).post("/api/auth/reset-password").send({ token, password: "short" });
		assert.equal(short.status, 400);
		const ok = await request(app).post("/api/auth/reset-password").send({ token, password: "brand-new-pass" });
		assert.equal(ok.status, 200);

		const again = await request(app).post("/api/auth/reset-password").send({ token, password: "another-pass-1" });
		assert.equal(again.status, 400, "link is single use");
		assert.equal((await agent.get("/api/auth/me")).status, 401, "old session is signed out");
		assert.equal((await request(app).post("/api/auth/login").send({ email: "s@x.io", password: "password123" })).status, 401);
		const login = request.agent(app);
		assert.equal((await login.post("/api/auth/login").send({ email: "s@x.io", password: "brand-new-pass" })).status, 200);
		assert.equal((await login.get("/api/auth/me")).status, 200, "new sessions work");
	});

	test("expired and made-up tokens are refused", async () => {
		await seller("s@x.io");
		await request(app).post("/api/auth/forgot-password").send({ email: "s@x.io" });
		const token = tokenFrom(outbox[0]);
		await User.updateOne({ email: "s@x.io" }, { resetTokenExpires: new Date(Date.now() - 1000) });
		assert.equal((await request(app).post("/api/auth/reset-password").send({ token, password: "brand-new-pass" })).status, 400);
		assert.equal((await request(app).post("/api/auth/reset-password").send({ token: "a".repeat(64), password: "brand-new-pass" })).status, 400);
		assert.equal((await request(app).post("/api/auth/reset-password").send({ token: "not-hex", password: "brand-new-pass" })).status, 400);
	});

	test("shopper: reset is per store and the link points to that store", async () => {
		const owner = await seller("owner@x.io");
		const store = (await owner.post("/api/stores").send({ name: "Glow Skin" })).body.store;
		const owner2 = await seller("owner2@x.io");
		const store2 = (await owner2.post("/api/stores").send({ name: "Other Shop" })).body.store;

		const shopper = request.agent(app);
		await shopper.post(`/api/public/stores/${store.slug}/account/register`).send({ name: "Sana", email: "sana@x.io", password: "password123" });

		// Same email at another store has no account there: nothing is sent.
		await request(app).post(`/api/public/stores/${store2.slug}/account/forgot-password`).send({ email: "sana@x.io" });
		assert.equal(outbox.length, 0);
		// A seller reset does not touch the shopper account.
		await request(app).post("/api/auth/forgot-password").send({ email: "sana@x.io" });
		assert.equal(outbox.length, 0);

		await request(app).post(`/api/public/stores/${store.slug}/account/forgot-password`).send({ email: "sana@x.io" });
		assert.equal(outbox.length, 1);
		assert.match(outbox[0].subject, /Glow Skin/);
		assert.match(outbox[0].text, new RegExp(`http://shop\\.test/${store.slug}/account/reset-password\\?token=`));
		const token = tokenFrom(outbox[0]);

		// The token only works on its own store.
		assert.equal((await request(app).post(`/api/public/stores/${store2.slug}/account/reset-password`).send({ token, password: "new-shop-pass" })).status, 400);
		await sleep(1100);
		assert.equal((await request(app).post(`/api/public/stores/${store.slug}/account/reset-password`).send({ token, password: "new-shop-pass" })).status, 200);

		assert.equal((await shopper.get(`/api/public/stores/${store.slug}/account/me`)).body.customer, null, "old shopper session signed out");
		const login = await request(app).post(`/api/public/stores/${store.slug}/account/login`).send({ email: "sana@x.io", password: "new-shop-pass" });
		assert.equal(login.status, 200);
	});
});
