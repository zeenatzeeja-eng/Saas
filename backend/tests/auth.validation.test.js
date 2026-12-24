import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
const { default: app } = await import("../src/app.js");

// These tests never reach the database, so they run without MongoDB.

test("register rejects an invalid email", async () => {
	const res = await request(app)
		.post("/api/auth/register")
		.send({ name: "Ayesha", email: "not-an-email", password: "password123" });
	assert.equal(res.status, 400);
	assert.equal(res.body.error.details[0].field, "email");
});

test("register rejects a short password", async () => {
	const res = await request(app)
		.post("/api/auth/register")
		.send({ name: "Ayesha", email: "a@example.com", password: "short" });
	assert.equal(res.status, 400);
	assert.equal(res.body.error.details[0].field, "password");
});

test("login rejects a missing body", async () => {
	const res = await request(app).post("/api/auth/login").send({});
	assert.equal(res.status, 400);
});

test("GET /api/auth/me without a cookie returns 401", async () => {
	const res = await request(app).get("/api/auth/me");
	assert.equal(res.status, 401);
});

test("GET /api/auth/me with a garbage token returns 401", async () => {
	const res = await request(app)
		.get("/api/auth/me")
		.set("Cookie", "token=garbage");
	assert.equal(res.status, 401);
});

test("GET /api/auth/me with a token signed by another secret returns 401", async () => {
	const forged = jwt.sign(
		{ userId: "665f1c2a9b3e4a0012ab34cd" },
		"some-other-secret-some-other-secret",
	);
	const res = await request(app)
		.get("/api/auth/me")
		.set("Cookie", `token=${forged}`);
	assert.equal(res.status, 401);
});
