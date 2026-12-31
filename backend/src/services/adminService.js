import mongoose from "mongoose";
import { Store } from "../models/Store.js";
import { User } from "../models/User.js";
import { Plan } from "../models/Plan.js";
import { Product } from "../models/Product.js";
import { Order } from "../models/Order.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../config/logger.js";
import { toPublicPlan } from "./planService.js";
import { FEATURE_KEYS, LIMIT_KEYS } from "../config/plans.js";

const LIVE = { status: { $nin: ["cancelled", "awaiting_payment"] } };

export async function platformStats() {
	const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
	const [stores, active, suspended, sellers, customers, products, orderAgg, recentAgg] = await Promise.all([
		Store.countDocuments(),
		Store.countDocuments({ status: "active" }),
		Store.countDocuments({ status: "suspended" }),
		User.countDocuments({ role: "store_admin" }),
		User.countDocuments({ role: "customer" }),
		Product.countDocuments(),
		Order.aggregate([{ $match: LIVE }, { $group: { _id: null, count: { $sum: 1 }, gmv: { $sum: { $subtract: ["$total", { $ifNull: ["$return.refundAmount", 0] }] } } } }]),
		Order.aggregate([
			{ $match: { ...LIVE, createdAt: { $gte: since } } },
			{ $group: { _id: null, count: { $sum: 1 }, gmv: { $sum: { $subtract: ["$total", { $ifNull: ["$return.refundAmount", 0] }] } } } },
		]),
	]);
	return {
		stores,
		activeStores: active,
		suspendedStores: suspended,
		sellers,
		customers,
		products,
		orders: orderAgg[0]?.count ?? 0,
		gmv: orderAgg[0]?.gmv ?? 0,
		last30Days: { orders: recentAgg[0]?.count ?? 0, gmv: recentAgg[0]?.gmv ?? 0 },
	};
}

export async function listStores({ q, status, page, limit }) {
	const filter = {};
	if (status) filter.status = status;
	if (q) {
		const rx = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
		const owners = await User.find({ role: "store_admin", $or: [{ email: rx }, { name: rx }] }).select("_id");
		filter.$or = [{ name: rx }, { slug: rx }, { ownerId: { $in: owners.map((o) => o._id) } }];
	}
	const [stores, total] = await Promise.all([
		Store.find(filter)
			.select("name slug status ownerId planId createdAt")
			.populate("ownerId", "name email")
			.populate("planId", "key name")
			.sort({ createdAt: -1 })
			.skip((page - 1) * limit)
			.limit(limit),
		Store.countDocuments(filter),
	]);
	const ids = stores.map((s) => s._id);
	const [productCounts, orderStats] = await Promise.all([
		Product.aggregate([{ $match: { storeId: { $in: ids } } }, { $group: { _id: "$storeId", n: { $sum: 1 } } }]),
		Order.aggregate([
			{ $match: { storeId: { $in: ids }, ...LIVE } },
			{ $group: { _id: "$storeId", n: { $sum: 1 }, gmv: { $sum: { $subtract: ["$total", { $ifNull: ["$return.refundAmount", 0] }] } } } },
		]),
	]);
	const pc = new Map(productCounts.map((r) => [String(r._id), r.n]));
	const oc = new Map(orderStats.map((r) => [String(r._id), r]));
	return {
		total,
		items: stores.map((s) => ({
			id: String(s._id),
			name: s.name,
			slug: s.slug,
			status: s.status,
			owner: s.ownerId ? { name: s.ownerId.name, email: s.ownerId.email } : null,
			plan: s.planId ? { key: s.planId.key, name: s.planId.name } : null,
			products: pc.get(String(s._id)) ?? 0,
			orders: oc.get(String(s._id))?.n ?? 0,
			gmv: oc.get(String(s._id))?.gmv ?? 0,
			createdAt: s.createdAt,
		})),
	};
}

async function findStore(id) {
	const store = mongoose.isValidObjectId(id) ? await Store.findById(id) : null;
	if (!store) throw new AppError(404, "Store not found");
	return store;
}

export async function setStoreStatus(id, status, adminId) {
	const store = await findStore(id);
	store.status = status;
	await store.save();
	logger.info({ storeId: id, status, adminId }, "store status changed by admin");
	return { id: String(store._id), status: store.status };
}

export async function setStorePlan(id, planKey) {
	const [store, plan] = await Promise.all([findStore(id), Plan.findOne({ key: planKey })]);
	if (!plan) throw new AppError(404, "Plan not found");
	store.planId = plan._id;
	await store.save();
	return { id: String(store._id), plan: { key: plan.key, name: plan.name } };
}

export async function listPlans() {
	const plans = await Plan.find().sort({ sortOrder: 1, createdAt: 1 });
	const counts = await Store.aggregate([{ $group: { _id: "$planId", n: { $sum: 1 } } }]);
	const byPlan = new Map(counts.map((c) => [String(c._id), c.n]));
	return plans.map((p) => ({ ...toPublicPlan(p), stores: byPlan.get(String(p._id)) ?? 0 }));
}

// Only the fields sent are changed; changes apply at once to every store on the plan.
export async function updatePlan(key, changes) {
	const plan = await Plan.findOne({ key });
	if (!plan) throw new AppError(404, "Plan not found");
	for (const field of ["name", "priceMonthly", "trialDays"]) {
		if (changes[field] !== undefined) plan[field] = changes[field];
	}
	for (const k of LIMIT_KEYS) {
		if (changes.limits?.[k] !== undefined) plan.limits[k] = changes.limits[k];
	}
	for (const k of FEATURE_KEYS) {
		if (changes.features?.[k] !== undefined) plan.features[k] = changes.features[k];
	}
	await plan.save();
	logger.info({ plan: key }, "plan updated by admin");
	return toPublicPlan(plan);
}
