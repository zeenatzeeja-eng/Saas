import { describe, test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
const { default: app } = await import("../src/app.js");
const { User } = await import("../src/models/User.js");

// Read after the imports above, because importing env.js loads the .env file.
const MONGODB_URI = process.env.MONGODB_URI;
const TEST_DB_NAME = "beauty-saas-test";
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

const creds = {
	name: "Ayesha",
	email: "ayesha@example.com",
	password: "password123",
};

describe("auth with database", { skip }, () => {
	before(async () => {
		// Same cluster, separate database. dbName overrides any name inside the URI.
		await mongoose.connect(MONGODB_URI, { dbName: TEST_DB_NAME });
		// This suite deletes all users, so stop unless we are on the test database.
		assert.equal(mongoose.connection.name, TEST_DB_NAME);
		await User.init(); // make sure the unique index exists before tests start
	});

	beforeEach(async () => {
		await User.deleteMany({});
	});

	after(async () => {
		await mongoose.disconnect();
	});

	test("register creates a seller, sets an httpOnly cookie and hides the hash", async () => {
		const res = await request(app).post("/api/auth/register").send(creds);
		assert.equal(res.status, 201);
		assert.equal(res.body.user.role, "store_admin");
		assert.equal(res.body.user.storeId, null);
		assert.equal(res.body.user.passwordHash, undefined);
		const cookie = res.headers["set-cookie"][0];
		assert.match(cookie, /token=/);
		assert.match(cookie, /HttpOnly/);
	});

	test("password is stored hashed, never as plain text", async () => {
		await request(app).post("/api/auth/register").send(creds);
		const user = await User.findOne({ email: creds.email }).select(
			"+passwordHash",
		);
		assert.notEqual(user.passwordHash, creds.password);
		assert.match(user.passwordHash, /^\$2[aby]\$/);
	});

	test("register ignores a role sent by the client", async () => {
		const res = await request(app)
			.post("/api/auth/register")
			.send({ ...creds, role: "super_admin" });
		assert.equal(res.status, 201);
		assert.equal(res.body.user.role, "store_admin");
	});

	test("duplicate email returns 409, even with different letter case", async () => {
		await request(app).post("/api/auth/register").send(creds);
		const res = await request(app)
			.post("/api/auth/register")
			.send({ ...creds, email: "AYESHA@example.com" });
		assert.equal(res.status, 409);
	});

	test("login works, and wrong password and unknown email give the same message", async () => {
		await request(app).post("/api/auth/register").send(creds);

		const ok = await request(app)
			.post("/api/auth/login")
			.send({ email: creds.email, password: creds.password });
		assert.equal(ok.status, 200);

		const wrong = await request(app)
			.post("/api/auth/login")
			.send({ email: creds.email, password: "wrong-password" });
		const unknown = await request(app)
			.post("/api/auth/login")
			.send({ email: "nobody@example.com", password: "password123" });
		assert.equal(wrong.status, 401);
		assert.equal(unknown.status, 401);
		assert.equal(wrong.body.error.message, unknown.body.error.message);
	});

	test("a blocked user cannot log in", async () => {
		await request(app).post("/api/auth/register").send(creds);
		await User.updateOne({ email: creds.email }, { status: "blocked" });
		const res = await request(app)
			.post("/api/auth/login")
			.send({ email: creds.email, password: creds.password });
		assert.equal(res.status, 403);
	});

	test("/me shows the seller needs onboarding", async () => {
		const agent = request.agent(app);
		await agent.post("/api/auth/register").send(creds);
		const res = await agent.get("/api/auth/me");
		assert.equal(res.status, 200);
		assert.equal(res.body.user.email, creds.email);
		assert.equal(res.body.user.storeId, null);
		assert.equal(res.body.needsOnboarding, true);
	});

	test("blocking a user ends their existing session immediately", async () => {
		const agent = request.agent(app);
		await agent.post("/api/auth/register").send(creds);
		await User.updateOne({ email: creds.email }, { status: "blocked" });
		const res = await agent.get("/api/auth/me");
		assert.equal(res.status, 403);
	});

	test("logout clears the session", async () => {
		const agent = request.agent(app);
		await agent.post("/api/auth/register").send(creds);
		await agent.post("/api/auth/logout");
		const res = await agent.get("/api/auth/me");
		assert.equal(res.status, 401);
	});
});
