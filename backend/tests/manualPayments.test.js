import { describe, test, before, beforeEach, after, mock } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { Buffer } from "node:buffer";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-123";
process.env.CLOUDINARY_CLOUD_NAME = "test-cloud";
process.env.CLOUDINARY_API_KEY = "test-key";
process.env.CLOUDINARY_API_SECRET = "test-secret";
const { default: app } = await import("../src/app.js");
const { default: cloudinary } = await import("../src/config/cloudinary.js");
const { syncPlans } = await import("../src/services/planService.js");
const models = {
	User: (await import("../src/models/User.js")).User,
	Store: (await import("../src/models/Store.js")).Store,
	Plan: (await import("../src/models/Plan.js")).Plan,
	PaymentRequest: (await import("../src/models/PaymentRequest.js")).PaymentRequest,
	PlatformSetting: (await import("../src/models/PlatformSetting.js")).PlatformSetting,
};
const MONGODB_URI = process.env.MONGODB_URI;
const skip = MONGODB_URI ? false : "MONGODB_URI is not set";
const DAY = 24 * 60 * 60 * 1000;
const PNG = Buffer.from("89504e470d0a1a0a", "hex");
const BANK = "Meezan Bank, Account 0123-456789, Title: Platform Owner";

async function seller(email) {
	const agent = request.agent(app);
	await agent.post("/api/auth/register").send({ name: "Seller", email, password: "password123" });
	const store = await agent.post("/api/stores").send({ name: "Glow Skin" });
	return { agent, storeId: store.body.store.id };
}

async function superAdmin() {
	await models.User.create({ name: "Admin", email: "admin@x.io", passwordHash: await bcrypt.hash("admin-password-1", 4), role: "super_admin" });
	const agent = request.agent(app);
	await agent.post("/api/auth/login").send({ email: "admin@x.io", password: "admin-password-1" });
	return agent;
}

const sendReceipt = (agent, fields = {}, withImage = true) => {
	let req = agent
		.post("/api/billing/manual")
		.field("plan", fields.plan ?? "pro")
		.field("method", fields.method ?? "jazzcash")
		.field("reference", fields.reference ?? "TXN-778899");
	if (withImage) req = req.attach("image", PNG, { filename: "receipt.png", contentType: "image/png" });
	return req;
};

describe("plan payments by bank transfer / JazzCash (premium plans step 4b)", { skip }, () => {
	let uploads;
	before(async () => {
		await mongoose.connect(MONGODB_URI, { dbName: "beauty-saas-test" });
		await Promise.all(Object.values(models).map((M) => M.init()));
	});
	beforeEach(async () => {
		await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
		await syncPlans();
		uploads = [];
		mock.method(cloudinary.uploader, "upload_stream", (options, callback) => ({
			end: () => {
				const id = `${options.folder}/receipt${uploads.length + 1}`;
				uploads.push(options.folder);
				callback(null, { secure_url: `https://res.cloudinary.com/test/${id}.png`, public_id: id });
			},
		}));
		mock.method(cloudinary.uploader, "destroy", async () => ({ result: "ok" }));
	});
	after(async () => {
		mock.restoreAll();
		await mongoose.disconnect();
	});

	test("the admin turns it on with account details; sellers then see where to pay", async () => {
		const admin = await superAdmin();
		const { agent } = await seller("m1@x.io");
		assert.equal((await sendReceipt(agent)).status, 400, "off by default");

		const empty = await admin.put("/api/admin/settings/manual-payment").send({ enabled: true, instructions: "  " });
		assert.equal(empty.status, 400, "needs account details first");
		const saved = await admin.put("/api/admin/settings/manual-payment").send({ enabled: true, instructions: BANK });
		assert.deepEqual(saved.body.manualPayment, { enabled: true, instructions: BANK });

		const billing = (await agent.get("/api/billing")).body.billing;
		assert.equal(billing.payments.manual, true);
		assert.equal(billing.manual.instructions, BANK);
		assert.equal((await agent.put("/api/admin/settings/manual-payment").send({ enabled: false, instructions: "" })).status, 403, "sellers can't change it");
	});

	test("seller sends a receipt; it waits, one at a time, and the plan does not change yet", async () => {
		const admin = await superAdmin();
		await admin.put("/api/admin/settings/manual-payment").send({ enabled: true, instructions: BANK });
		const { agent, storeId } = await seller("m2@x.io");

		assert.equal((await sendReceipt(agent, {}, false)).status, 400, "receipt image required");
		assert.equal((await sendReceipt(agent, { reference: "x" })).status, 400, "reference required");
		const sent = await sendReceipt(agent);
		assert.equal(sent.status, 201, JSON.stringify(sent.body));
		assert.equal(uploads[0], `saas/${storeId}/receipts`);
		const latest = sent.body.billing.manual.latest;
		assert.equal(latest.status, "pending");
		assert.equal(latest.amount, 250000);
		assert.equal(latest.method, "jazzcash");
		assert.ok(!JSON.stringify(sent.body).includes("publicId"));
		assert.equal(sent.body.billing.plan.key, "free", "nothing changes until approved");
		assert.equal((await sendReceipt(agent)).status, 409, "only one waiting receipt");
	});

	test("approval turns the plan on for 30 days; paying again early adds 30 more", async () => {
		const admin = await superAdmin();
		await admin.put("/api/admin/settings/manual-payment").send({ enabled: true, instructions: BANK });
		const { agent, storeId } = await seller("m3@x.io");
		await sendReceipt(agent);

		const list = await admin.get("/api/admin/payments?status=pending");
		assert.equal(list.body.total, 1);
		const item = list.body.payments[0];
		assert.equal(item.store.ownerEmail, "m3@x.io");
		assert.match(item.receiptUrl, /^https:\/\/res\.cloudinary\.com\//);

		const approved = await admin.post(`/api/admin/payments/${item.id}/approve`);
		assert.equal(approved.status, 200, JSON.stringify(approved.body));
		assert.equal((await admin.post(`/api/admin/payments/${item.id}/approve`)).status, 409, "only once");

		let billing = (await agent.get("/api/billing")).body.billing;
		assert.equal(billing.plan.key, "pro");
		assert.equal(billing.subscription.provider, "manual");
		const firstEnd = new Date(billing.subscription.currentPeriodEnd).getTime();
		assert.ok(Math.abs(firstEnd - (Date.now() + 30 * DAY)) < 60_000, "about 30 days from now");

		await sendReceipt(agent, { reference: "TXN-RENEW" });
		const renewal = (await admin.get("/api/admin/payments?status=pending")).body.payments[0];
		await admin.post(`/api/admin/payments/${renewal.id}/approve`);
		billing = (await agent.get("/api/billing")).body.billing;
		assert.equal(new Date(billing.subscription.currentPeriodEnd).getTime(), firstEnd + 30 * DAY, "renewal adds to the current end");
		assert.equal((await models.Store.findById(storeId)).subscription.status, "active");
	});

	test("rejection keeps the plan and tells the seller why; they can send a new receipt", async () => {
		const admin = await superAdmin();
		await admin.put("/api/admin/settings/manual-payment").send({ enabled: true, instructions: BANK });
		const { agent } = await seller("m4@x.io");
		await sendReceipt(agent);
		const item = (await admin.get("/api/admin/payments")).body.payments[0];

		assert.equal((await admin.post(`/api/admin/payments/${item.id}/reject`).send({ reason: "" })).status, 400);
		const rejected = await admin.post(`/api/admin/payments/${item.id}/reject`).send({ reason: "Amount on the receipt is Rs 2,000, not Rs 2,500" });
		assert.equal(rejected.body.payment.status, "rejected");

		const billing = (await agent.get("/api/billing")).body.billing;
		assert.equal(billing.plan.key, "free");
		assert.equal(billing.manual.latest.status, "rejected");
		assert.match(billing.manual.latest.rejectReason, /Rs 2,000/);
		assert.equal((await sendReceipt(agent, { reference: "TXN-NEW" })).status, 201, "can try again");
	});

	test("stores paying by card can't send receipts; sellers can't use the admin pages", async () => {
		const admin = await superAdmin();
		await admin.put("/api/admin/settings/manual-payment").send({ enabled: true, instructions: BANK });
		const { agent, storeId } = await seller("m5@x.io");
		await models.Store.updateOne(
			{ _id: storeId },
			{ $set: { "subscription.provider": "stripe", "subscription.status": "active", "subscription.stripeSubscriptionId": "sub_1" } },
		);
		const res = await sendReceipt(agent);
		assert.equal(res.status, 409);
		assert.match(res.body.error.message, /pay by card/);
		assert.equal((await agent.get("/api/admin/payments")).status, 403);
	});
});
