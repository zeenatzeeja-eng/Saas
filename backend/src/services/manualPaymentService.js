import mongoose from "mongoose";
import { logger } from "../config/logger.js";
import { PaymentRequest } from "../models/PaymentRequest.js";
import { Plan } from "../models/Plan.js";
import { PlatformSetting } from "../models/PlatformSetting.js";
import { Store } from "../models/Store.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { deleteImage, uploadImage } from "./imageService.js";
import { hasLiveStripe } from "./subscriptionService.js";

// Plan payments by bank transfer / JazzCash / Easypaisa (docs/premium-plans.md, step 4b):
// the seller uploads a receipt, the super admin approves it, and the plan runs for
// 30 days. When that period ends without a new approval, the gatekeeper moves the
// store back to Free (accessService.currentPlan).

export const MANUAL_PERIOD_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

// ---- Platform settings (super admin) ----

export async function getManualSettings() {
	const doc = await PlatformSetting.findOne({ key: "main" }).lean();
	return { enabled: Boolean(doc?.manualPayment?.enabled), instructions: doc?.manualPayment?.instructions ?? "" };
}

export async function saveManualSettings({ enabled, instructions }) {
	if (enabled && !instructions.trim()) {
		throw new AppError(400, "Add the account details sellers should pay to before turning this on");
	}
	await PlatformSetting.updateOne(
		{ key: "main" },
		{ $set: { "manualPayment.enabled": enabled, "manualPayment.instructions": instructions } },
		{ upsert: true },
	);
	return getManualSettings();
}

// ---- Response shapes (Cloudinary publicId stays on the server) ----

export function toPublicPayment(r) {
	return {
		id: String(r._id),
		plan: r.planKey,
		amount: r.amount,
		method: r.method,
		reference: r.reference,
		receiptUrl: r.receipt?.url ?? null,
		status: r.status,
		rejectReason: r.rejectReason || "",
		createdAt: r.createdAt,
		reviewedAt: r.reviewedAt,
		periodEnd: r.periodEnd,
	};
}

// The store's newest request (waiting, or the last decision), for the Billing page.
export async function latestPaymentFor(storeId) {
	const r = await PaymentRequest.findOne({ storeId }).sort({ createdAt: -1 });
	return r ? toPublicPayment(r) : null;
}

// ---- Seller ----

export async function submitPayment(storeId, { plan: planKey, method, reference }, file) {
	const settings = await getManualSettings();
	if (!settings.enabled) throw new AppError(400, "Bank transfer payments are not available right now");
	const plan = await Plan.findOne({ key: planKey });
	if (!plan || plan.priceMonthly <= 0) throw new AppError(400, "Choose a paid plan");
	const store = await Store.findById(storeId).select("subscription");
	if (!store) throw new AppError(404, "Store not found");
	if (hasLiveStripe(store.subscription)) {
		throw new AppError(409, "You already pay by card. Use Manage subscription to change your plan.");
	}
	if (await PaymentRequest.exists({ storeId, status: "pending" })) {
		throw new AppError(409, "You already sent a receipt. Please wait until it is checked.");
	}
	if (!file) throw new AppError(400, "Upload a photo or screenshot of your receipt");

	const receipt = await uploadImage(file.buffer, `saas/${storeId}/receipts`);
	try {
		const request = await PaymentRequest.create({
			storeId,
			planKey: plan.key,
			amount: plan.priceMonthly,
			method,
			reference,
			receipt,
		});
		logger.info({ storeId: String(storeId), plan: plan.key, requestId: String(request._id) }, "manual plan payment sent");
		return toPublicPayment(request);
	} catch (err) {
		await deleteImage(receipt.publicId);
		// Two submits at the same moment: the unique index lets only one through.
		if (err?.code === 11000) throw new AppError(409, "You already sent a receipt. Please wait until it is checked.");
		throw err;
	}
}

// ---- Super admin ----

export async function listPayments({ status, page, limit }) {
	const filter = status ? { status } : {};
	const [items, total] = await Promise.all([
		PaymentRequest.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
		PaymentRequest.countDocuments(filter),
	]);
	const stores = await Store.find({ _id: { $in: items.map((r) => r.storeId) } }).select("name slug ownerId");
	const owners = await User.find({ _id: { $in: stores.map((s) => s.ownerId) } }).select("email");
	const storeById = new Map(stores.map((s) => [String(s._id), s]));
	const emailById = new Map(owners.map((u) => [String(u._id), u.email]));
	return {
		total,
		items: items.map((r) => {
			const s = storeById.get(String(r.storeId));
			return {
				...toPublicPayment(r),
				store: s ? { id: String(s._id), name: s.name, slug: s.slug, ownerEmail: emailById.get(String(s.ownerId)) ?? null } : null,
			};
		}),
	};
}

async function pendingRequest(id) {
	const r = mongoose.isValidObjectId(id) ? await PaymentRequest.findById(id) : null;
	if (!r) throw new AppError(404, "Payment not found");
	if (r.status !== "pending") throw new AppError(409, "This payment was already checked");
	return r;
}

// Approve: the plan runs 30 days. Paying again for the same plan before it ends adds
// 30 days to the current end, so early renewals lose nothing.
export async function approvePayment(id, adminId, now = new Date()) {
	const request = await pendingRequest(id);
	const [store, plan] = await Promise.all([
		Store.findById(request.storeId).populate("planId"),
		Plan.findOne({ key: request.planKey }),
	]);
	if (!store) throw new AppError(404, "Store not found");
	if (!plan) throw new AppError(404, "Plan not found");
	if (hasLiveStripe(store.subscription)) {
		throw new AppError(409, "This store already pays by card. Reject this receipt instead.");
	}
	const sub = store.subscription ?? {};
	const samePlanRunning =
		sub.provider === "manual" && store.planId?.key === plan.key && sub.currentPeriodEnd && new Date(sub.currentPeriodEnd) > now;
	const start = samePlanRunning ? new Date(sub.currentPeriodEnd) : now;
	const periodEnd = new Date(start.getTime() + MANUAL_PERIOD_DAYS * DAY_MS);

	// Only one admin click wins, even if two happen at once.
	const won = await PaymentRequest.findOneAndUpdate(
		{ _id: request._id, status: "pending" },
		{ $set: { status: "approved", reviewedBy: adminId, reviewedAt: now, periodEnd } },
		{ returnDocument: "after" },
	);
	if (!won) throw new AppError(409, "This payment was already checked");

	store.planId = plan._id;
	store.subscription.status = "active";
	store.subscription.provider = "manual";
	store.subscription.currentPeriodEnd = periodEnd;
	await store.save();
	logger.info({ storeId: String(store._id), plan: plan.key, periodEnd, adminId: String(adminId) }, "manual plan payment approved");
	return toPublicPayment(won);
}

export async function rejectPayment(id, adminId, reason, now = new Date()) {
	const request = await pendingRequest(id);
	const won = await PaymentRequest.findOneAndUpdate(
		{ _id: request._id, status: "pending" },
		{ $set: { status: "rejected", rejectReason: reason, reviewedBy: adminId, reviewedAt: now } },
		{ returnDocument: "after" },
	);
	if (!won) throw new AppError(409, "This payment was already checked");
	logger.info({ storeId: String(request.storeId), requestId: String(id), adminId: String(adminId) }, "manual plan payment rejected");
	return toPublicPayment(won);
}
