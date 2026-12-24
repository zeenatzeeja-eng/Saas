import mongoose from "mongoose";
import { Coupon } from "../models/Coupon.js";
import { AppError } from "../utils/AppError.js";

const rs = (paisa) => `Rs ${(paisa / 100).toLocaleString("en-PK")}`;

// Why a code cannot be used right now, or "" when it can.
function whyNot(coupon, subtotal, now = new Date()) {
	if (!coupon || !coupon.isActive) return "This code is not valid";
	if (coupon.startsAt && coupon.startsAt > now) return "This code is not active yet";
	if (coupon.endsAt && coupon.endsAt < now) return "This code has expired";
	if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) return "This code has been fully used";
	if (subtotal < coupon.minSubtotal) return `Spend at least ${rs(coupon.minSubtotal)} to use this code`;
	return "";
}

export function discountFor(coupon, subtotal) {
	// Percent discounts are rounded to whole rupees (100 paisa) so prices stay clean.
	if (coupon.type === "percent") {
		return Math.min(subtotal, Math.round((subtotal * coupon.value) / 100 / 100) * 100);
	}
	if (coupon.type === "fixed") return Math.min(subtotal, coupon.value);
	return 0; // free_delivery changes the delivery fee instead
}

// { coupon, discount, freeDelivery } or { error }. Unknown codes give the same message as inactive ones.
export async function evaluateCoupon(storeId, code, subtotal) {
	const clean = String(code ?? "").trim().toUpperCase();
	if (!clean) return null;
	const coupon = await Coupon.findOne({ storeId, code: clean });
	const error = whyNot(coupon, subtotal);
	if (error) return { code: clean, error };
	return {
		code: coupon.code,
		coupon,
		discount: discountFor(coupon, subtotal),
		freeDelivery: coupon.type === "free_delivery",
	};
}

// Counts one use inside the order transaction; fails if the last use was just taken.
export async function useCoupon(couponId, session) {
	const res = await Coupon.updateOne(
		{
			_id: couponId,
			isActive: true,
			$or: [{ maxUses: null }, { $expr: { $lt: ["$usedCount", "$maxUses"] } }],
		},
		{ $inc: { usedCount: 1 } },
		{ session },
	);
	if (res.modifiedCount !== 1) throw new AppError(409, "This code has just been fully used");
}

export async function releaseCoupon(couponId, session) {
	if (!couponId) return;
	await Coupon.updateOne({ _id: couponId, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } }, { session });
}

// ---- Seller CRUD ----

export const publicCoupon = (c) => ({
	id: String(c._id),
	code: c.code,
	type: c.type,
	value: c.value,
	minSubtotal: c.minSubtotal,
	maxUses: c.maxUses,
	usedCount: c.usedCount,
	startsAt: c.startsAt,
	endsAt: c.endsAt,
	isActive: c.isActive,
	createdAt: c.createdAt,
});

export function listCoupons(storeId) {
	return Coupon.find({ storeId }).sort({ createdAt: -1 });
}

async function find(storeId, id) {
	const c = mongoose.isValidObjectId(id) ? await Coupon.findOne({ _id: id, storeId }) : null;
	if (!c) throw new AppError(404, "Coupon not found");
	return c;
}

function checkRules(data) {
	if (data.type === "percent" && (data.value < 1 || data.value > 100)) {
		throw new AppError(400, "Percent discount must be 1 to 100");
	}
	if (data.type === "fixed" && data.value < 1) throw new AppError(400, "Enter the discount amount");
	if (data.startsAt && data.endsAt && data.endsAt <= data.startsAt) {
		throw new AppError(400, "End date must be after the start date");
	}
}

export async function createCoupon(storeId, data) {
	checkRules(data);
	try {
		return await Coupon.create({ ...data, storeId });
	} catch (err) {
		if (err.code === 11000) throw new AppError(409, "You already have a coupon with this code");
		throw err;
	}
}

export async function updateCoupon(storeId, id, data) {
	checkRules(data);
	const c = await find(storeId, id);
	c.set(data);
	try {
		await c.save();
	} catch (err) {
		if (err.code === 11000) throw new AppError(409, "You already have a coupon with this code");
		throw err;
	}
	return c;
}

export async function deleteCoupon(storeId, id) {
	const c = await find(storeId, id);
	await c.deleteOne();
}
