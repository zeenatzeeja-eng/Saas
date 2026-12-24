import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import express from "express";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
const { default: app } = await import("../src/app.js");
const { verifyToken, clearAuthCookie } = await import("../src/utils/token.js");
const { rateLimit } = await import("../src/middleware/rateLimit.js");
const { isSafeLink, isSafeImageUrl } = await import("../src/validators/appearance.js");
const { bannerPublicId } = await import("../src/services/storefrontService.js");

// These tests never reach the database.

test("tokens signed with another algorithm are rejected", () => {
	const token = jwt.sign({ userId: "x" }, process.env.JWT_SECRET, { algorithm: "HS512" });
	assert.throws(() => verifyToken(token));
});

test("logout clears the cookie with the same security flags it was set with", async () => {
	const res = await request(app).post("/api/auth/logout");
	const cookie = res.headers["set-cookie"][0];
	assert.match(cookie, /^token=;/);
	assert.match(cookie, /HttpOnly/);
	assert.match(cookie, /SameSite=Lax/);

	let opts;
	clearAuthCookie({ clearCookie: (_name, o) => (opts = o) });
	assert.equal(typeof opts, "object");
});

test("rate limiter blocks after max hits and answers 429", async () => {
	const limited = express();
	limited.use(
		rateLimit({ windowMs: 60000, max: 2, key: () => "k", message: "slow down", enabled: true }),
	);
	limited.get("/", (_req, res) => res.send("ok"));
	assert.equal((await request(limited).get("/")).status, 200);
	assert.equal((await request(limited).get("/")).status, 200);
	const third = await request(limited).get("/");
	assert.equal(third.status, 429);
	assert.equal(third.body.error.message, "slow down");
	assert.ok(third.headers["retry-after"]);
});

test("malformed JSON is a 400, not a 500", async () => {
	const res = await request(app)
		.post("/api/auth/login")
		.set("Content-Type", "application/json")
		.send("{bad json");
	assert.equal(res.status, 400);
});

test("isSafeLink allows site paths and http(s) only", () => {
	for (const ok of ["/about", "/glow/pages/x", "https://instagram.com/x", "http://a.com"]) {
		assert.ok(isSafeLink(ok), ok);
	}
	for (const bad of ["javascript:alert(1)", "//evil.com", "data:text/html,x", "about"]) {
		assert.ok(!isSafeLink(bad), bad);
	}
	assert.ok(isSafeImageUrl("https://res.cloudinary.com/a.png"));
	assert.ok(!isSafeImageUrl("http://res.cloudinary.com/a.png"));
});

test("bannerPublicId only returns ids inside this store's banner folder", () => {
	const base = "https://res.cloudinary.com/c/image/upload/v12";
	assert.equal(bannerPublicId(`${base}/saas/s1/banners/abc.jpg`, "s1"), "saas/s1/banners/abc");
	assert.equal(bannerPublicId(`${base}/saas/s2/banners/abc.jpg`, "s1"), null);
	assert.equal(bannerPublicId("https://evil.example/saas/s1/banners/a.jpg", "s1"), null);
	assert.equal(bannerPublicId("not a url", "s1"), null);
});
