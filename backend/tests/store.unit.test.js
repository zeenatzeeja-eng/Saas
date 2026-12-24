import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
const { default: app } = await import("../src/app.js");
const { slugify, buildSlug } = await import("../src/utils/slug.js");
const { createStoreSchema } = await import("../src/validators/store.js");

// These tests never reach the database, so they run without MongoDB.

test("slugify makes a clean lowercase slug", () => {
	assert.equal(slugify("Glow By Ayesha"), "glow-by-ayesha");
	assert.equal(slugify("  Skin & Co.  "), "skin-co");
	assert.equal(slugify("Café Rosé"), "cafe-rose");
});

test("slugify limits the length and never ends with a hyphen", () => {
	const slug = slugify("a".repeat(30) + " " + "b".repeat(30));
	assert.ok(slug.length <= 40);
	assert.ok(!slug.endsWith("-"));
});

test("buildSlug adds 4 digits, and falls back to 'store' for names with no latin letters", () => {
	assert.match(buildSlug("Glow Skin"), /^glow-skin-\d{4}$/);
	assert.match(buildSlug("گلو سکن"), /^store-\d{4}$/);
	assert.match(buildSlug("!!!"), /^store-\d{4}$/);
});

test("createStoreSchema keeps only the trimmed name", () => {
	const result = createStoreSchema.safeParse({
		name: "  Glow Skin  ",
		ownerId: "665f1c2a9b3e4a0012ab34cd",
		slug: "hacked",
		planId: "x",
	});
	assert.equal(result.success, true);
	assert.deepEqual(result.data, { name: "Glow Skin" });
});

test("createStoreSchema rejects a too short or too long name", () => {
	assert.equal(createStoreSchema.safeParse({ name: "a" }).success, false);
	assert.equal(
		createStoreSchema.safeParse({ name: "a".repeat(81) }).success,
		false,
	);
	assert.equal(createStoreSchema.safeParse({}).success, false);
});

test("POST /api/stores without a cookie returns 401", async () => {
	const res = await request(app)
		.post("/api/stores")
		.send({ name: "Glow Skin" });
	assert.equal(res.status, 401);
});

test("GET /api/stores/me without a cookie returns 401", async () => {
	const res = await request(app).get("/api/stores/me");
	assert.equal(res.status, 401);
});
