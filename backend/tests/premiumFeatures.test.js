import { describe, test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-key";
process.env.CLOUDINARY_API_SECRET = "test-secret";
const { default: app } = await import("../src/app.js");
const { syncPlans } = await import("../src/services/planService.js");
const models = {
	User: (await import("../src/models/User.js")).User,
	Store: (await import("../src/models/Store.js")).Store,
	Plan: (await import("../src/models/Plan.js")).Plan,
};
const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";

async function seller(email) {
	const agent = request.agent(app);
	await agent.post("/api/auth/register").send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	return { agent, storeId: store.body.store.id, slug: store.body.store.slug };
}
const setPlan = async (storeId, key) =>
	models.Store.updateOne({ _id: storeId }, { $set: { planId: (await models.Plan.findOne({ key }))._id } });
const publicStore = async (slug) => (await request(app).get(`/api/public/stores/${slug}`)).body.store;

describe("first premium features (premium plans step 5)", { skip }, () => {
	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all(Object.values(models).map((M) => M.init()));
	});
	beforeEach(async () => {
		await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
		await syncPlans();
	});
	after(async () => mongoose.disconnect());

	test("Free stores show the badge, have no tracking and can't change either", async () => {
		const { agent, slug } = await seller("p1@x.io");
		const store = await publicStore(slug);
		assert.equal(store.showPoweredBy, true);
		assert.equal(store.tracking, null);

		const branding = await agent.put("/api/settings/branding").send({ hidePoweredBy: true });
		assert.equal(branding.status, 403);
		assert.equal(branding.body.error.code, "PLAN_REQUIRED");
		assert.equal(branding.body.error.requiredPlan, "pro");
		assert.equal((await agent.put("/api/settings/tracking").send({ metaPixelId: "1234567890123", gaMeasurementId: "" })).status, 403);
	});

	test("Pro hides the badge and adds tracking IDs; only real IDs are accepted", async () => {
		const { agent, storeId, slug } = await seller("p2@x.io");
		await setPlan(storeId, "pro");

		assert.equal((await agent.put("/api/settings/branding").send({ hidePoweredBy: true })).status, 200);
		const bad = await agent.put("/api/settings/tracking").send({ metaPixelId: "123<script>alert(1)</script>", gaMeasurementId: "" });
		assert.equal(bad.status, 400, "script code is refused");
		assert.equal((await agent.put("/api/settings/tracking").send({ metaPixelId: "", gaMeasurementId: "UA-12345-1" })).status, 400, "old Universal Analytics IDs refused");
		const ok = await agent.put("/api/settings/tracking").send({ metaPixelId: "1234567890123", gaMeasurementId: "g-abc123xyz" });
		assert.equal(ok.status, 200, JSON.stringify(ok.body));
		assert.deepEqual(ok.body.settings.tracking, { metaPixelId: "1234567890123", gaMeasurementId: "G-ABC123XYZ" });

		const store = await publicStore(slug);
		assert.equal(store.showPoweredBy, false);
		assert.deepEqual(store.tracking, { metaPixelId: "1234567890123", gaMeasurementId: "G-ABC123XYZ" });
	});

	test("after a downgrade the badge returns and tracking stops, but settings are kept", async () => {
		const { agent, storeId, slug } = await seller("p3@x.io");
		await setPlan(storeId, "pro");
		await agent.put("/api/settings/branding").send({ hidePoweredBy: true });
		await agent.put("/api/settings/tracking").send({ metaPixelId: "1234567890123", gaMeasurementId: "" });

		await setPlan(storeId, "free");
		const store = await publicStore(slug);
		assert.equal(store.showPoweredBy, true);
		assert.equal(store.tracking, null);
		const settings = (await agent.get("/api/settings")).body.settings;
		assert.equal(settings.branding.hidePoweredBy, true, "saved for when they upgrade again");
		assert.equal(settings.tracking.metaPixelId, "1234567890123");
	});

	test("premium themes need Pro; a store keeps its premium theme after a downgrade", async () => {
		const { agent, storeId, slug } = await seller("p4@x.io");
		const locked = await agent.put("/api/storefront/theme").send({ key: "luxe" });
		assert.equal(locked.status, 403);
		assert.equal(locked.body.error.code, "PLAN_REQUIRED");
		assert.equal((await agent.put("/api/storefront/theme").send({ key: "minimal" })).status, 200, "free themes work");

		await setPlan(storeId, "pro");
		assert.equal((await agent.put("/api/storefront/theme").send({ key: "luxe" })).status, 200);

		await setPlan(storeId, "free");
		assert.equal((await request(app).get(`/api/public/stores/${slug}`)).body.theme.key, "luxe", "store keeps showing it");
		assert.equal((await agent.put("/api/storefront/theme").send({ key: "luxe", layout: "starter" })).status, 200, "re-applying the same theme is fine");
		assert.equal((await agent.put("/api/storefront/theme").send({ key: "bold" })).status, 403, "switching to another premium theme is not");
	});
});
