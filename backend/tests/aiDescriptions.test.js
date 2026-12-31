import { describe, test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-key";
process.env.CLOUDINARY_API_SECRET = "test-secret";
// Never call a real AI API from tests (dotenv will not override these empty values).
process.env.ANTHROPIC_API_KEY = "";
process.env.GEMINI_API_KEY = "";
process.env.GEMINI_MODEL = "gemini-test-model";
process.env.GEMINI_FALLBACK_MODELS = "";
const { default: app } = await import("../src/app.js");
const { setGeminiClient } = await import("../src/services/aiService.js");
const { syncPlans } = await import("../src/services/planService.js");
const { monthKey } = await import("../src/services/accessService.js");
const models = {
	User: (await import("../src/models/User.js")).User,
	Store: (await import("../src/models/Store.js")).Store,
	Plan: (await import("../src/models/Plan.js")).Plan,
};
const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

const COPY = {
	intro: "A creamy matte lipstick for everyday wear. Made for <b>busy</b> days.",
	highlights: ["Long-lasting colour", "Soft matte finish", "Easy to apply"],
	usage: "Apply on clean lips.",
};

// Fake Gemini (interactions API): answers with what the test sets, or fails.
function fakeGemini(reply) {
	const calls = [];
	return {
		calls,
		interactions: {
			create: async (params) => {
				calls.push(params);
				if (reply instanceof Error) throw reply;
				return { status: "completed", output_text: JSON.stringify(reply) };
			},
		},
	};
}

async function seller(email) {
	const agent = request.agent(app);
	await agent.post("/api/auth/register").send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	return { agent, storeId: store.body.store.id };
}
const write = (agent, body = { name: "Velvet Matte Lipstick", category: "Lips", notes: "long lasting, matte" }) =>
	agent.post("/api/products/ai-description").send(body);

describe("AI product descriptions and monthly credits (premium plans step 6)", { skip }, () => {
	let gemini;
	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all(Object.values(models).map((M) => M.init()));
	});
	beforeEach(async () => {
		await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
		await syncPlans();
		gemini = fakeGemini(COPY);
		setGeminiClient(gemini);
	});
	after(async () => {
		setGeminiClient(null);
		await mongoose.disconnect();
	});

	test("writes safe HTML from the AI's JSON and counts one credit", async () => {
		const { agent } = await seller("ai1@x.io");
		const status = await agent.get("/api/products/ai-description/status");
		assert.deepEqual(status.body, { enabled: true, credits: { used: 0, limit: 10 } });

		const res = await write(agent);
		assert.equal(res.status, 200, JSON.stringify(res.body));
		assert.equal(
			res.body.description,
			"<p>A creamy matte lipstick for everyday wear. Made for &lt;b&gt;busy&lt;/b&gt; days.</p><ul><li>Long-lasting colour</li><li>Soft matte finish</li><li>Easy to apply</li></ul><p>Apply on clean lips.</p>",
			"AI text is escaped, never treated as HTML",
		);
		assert.deepEqual(res.body.credits, { used: 1, limit: 10 });
		assert.match(gemini.calls[0].input, /<product_info>[\s\S]*Velvet Matte Lipstick[\s\S]*Lips[\s\S]*long lasting/);
		assert.equal((await agent.get("/api/billing")).body.billing.usage.aiCredits, 1, "Billing page shows it");
		assert.equal((await write(agent, { name: "x" })).status, 400, "needs a product name");
	});

	test("stops at the plan's monthly limit and says which plan has more", async () => {
		const { agent } = await seller("ai2@x.io");
		await models.Plan.updateOne({ key: "free" }, { $set: { "limits.aiCredits": 2 } });
		assert.equal((await write(agent)).status, 200);
		assert.equal((await write(agent)).status, 200);
		const third = await write(agent);
		assert.equal(third.status, 403);
		assert.equal(third.body.error.code, "PLAN_LIMIT");
		assert.equal(third.body.error.requiredPlan, "pro");
		assert.match(third.body.error.message, /all 2 AI credits/);
		assert.equal(gemini.calls.length, 2, "no AI call without a credit");
	});

	test("two clicks at the same moment can't pass the limit", async () => {
		const { agent, storeId } = await seller("ai3@x.io");
		await models.Plan.updateOne({ key: "free" }, { $set: { "limits.aiCredits": 1 } });
		const results = await Promise.all([write(agent), write(agent), write(agent)]);
		assert.equal(results.filter((r) => r.status === 200).length, 1);
		assert.equal((await models.Store.findById(storeId)).aiUsage.used, 1);
	});

	test("a failed AI answer gives the credit back", async () => {
		const { agent, storeId } = await seller("ai4@x.io");
		setGeminiClient(fakeGemini(Object.assign(new Error("bad key"), { status: 401 })));
		const res = await write(agent);
		assert.equal(res.status, 503);
		assert.equal((await models.Store.findById(storeId)).aiUsage.used, 0, "refunded");
	});

	test("a new month starts from zero again", async () => {
		const { agent, storeId } = await seller("ai5@x.io");
		await models.Plan.updateOne({ key: "free" }, { $set: { "limits.aiCredits": 1 } });
		await models.Store.updateOne({ _id: storeId }, { $set: { aiUsage: { month: "2020-01", used: 1 } } });
		const res = await write(agent);
		assert.equal(res.status, 200, "last month's use doesn't count");
		const saved = (await models.Store.findById(storeId)).aiUsage;
		assert.deepEqual({ month: saved.month, used: saved.used }, { month: monthKey(), used: 1 });
	});

	test("Business has more credits; without an AI key the feature is off", async () => {
		const { agent, storeId } = await seller("ai6@x.io");
		await models.Store.updateOne({ _id: storeId }, { $set: { planId: (await models.Plan.findOne({ key: "business" }))._id } });
		assert.equal((await agent.get("/api/products/ai-description/status")).body.credits.limit, 1000);

		setGeminiClient(null);
		const off = await agent.get("/api/products/ai-description/status");
		assert.equal(off.body.enabled, false);
		assert.equal((await write(agent)).status, 503);
	});
});
