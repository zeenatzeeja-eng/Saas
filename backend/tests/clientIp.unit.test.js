import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.PROXY_SECRET = "proxy-secret-for-tests-123456";
const { trustedClientIp } = await import("../src/middleware/clientIp.js");

const app = express();
app.use(trustedClientIp);
app.get("/ip", (req, res) => res.json({ ip: req.ip }));

test("visitor IP from the frontend proxy is used only with the right secret", async () => {
	const signed = await request(app).get("/ip").set("x-client-ip", "203.0.113.7").set("x-proxy-secret", "proxy-secret-for-tests-123456");
	assert.equal(signed.body.ip, "203.0.113.7");

	const forged = await request(app).get("/ip").set("x-client-ip", "203.0.113.7").set("x-proxy-secret", "guess");
	assert.notEqual(forged.body.ip, "203.0.113.7", "a wrong secret is ignored");

	const noSecret = await request(app).get("/ip").set("x-client-ip", "203.0.113.7");
	assert.notEqual(noSecret.body.ip, "203.0.113.7", "the header alone is ignored");

	const junk = await request(app).get("/ip").set("x-client-ip", "not-an-ip").set("x-proxy-secret", "proxy-secret-for-tests-123456");
	assert.notEqual(junk.body.ip, "not-an-ip", "only real IP addresses are accepted");
});
