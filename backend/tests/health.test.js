import { test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";

process.env.NODE_ENV = "test";
const { default: app } = await import("../src/app.js");

test("GET /api/health returns 503 when the database is not connected", async () => {
	const res = await request(app).get("/api/health");
	assert.equal(res.status, 503);
	assert.equal(res.body.status, "degraded");
	assert.equal(res.body.db, "disconnected");
});

test("unknown route returns a JSON 404", async () => {
	const res = await request(app).get("/api/does-not-exist");
	assert.equal(res.status, 404);
	assert.match(res.body.error.message, /Route not found/);
});
