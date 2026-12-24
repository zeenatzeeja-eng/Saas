import mongoose from "mongoose";
import { CheckoutAttempt } from "../models/CheckoutAttempt.js";
import { Store } from "../models/Store.js";
import { AppError } from "../utils/AppError.js";
import { priceCart } from "./orderService.js";

// A cart counts as abandoned this long after the shopper's last change.
export const ABANDON_AFTER_MINUTES = 30;

// Public: called from checkout once the shopper has typed a phone or email.
export async function trackCheckout(slug, { cartToken, items, customer }) {
	const store = await Store.findOne({ slug, status: "active" }).select("_id delivery");
	if (!store) throw new AppError(404, "Store not found");
	const priced = await priceCart(store, items);
	if (priced.lines.length === 0) return;
	await CheckoutAttempt.updateOne(
		{ storeId: store._id, token: cartToken, converted: false },
		{
			$set: {
				customer,
				items: priced.lines.map((l) => ({
					productId: l.productId,
					variantId: l.variantId,
					variantTitle: l.variantTitle,
					name: l.name,
					image: l.image,
					price: l.price,
					quantity: l.quantity,
				})),
				subtotal: priced.subtotal,
				dismissed: false,
			},
		},
		{ upsert: true },
	).catch((err) => {
		// The same token already belongs to a placed order: nothing to track.
		if (err.code !== 11000) throw err;
	});
}

export async function listAbandoned({ storeId, page, limit }) {
	const filter = {
		storeId,
		converted: false,
		dismissed: false,
		updatedAt: { $lt: new Date(Date.now() - ABANDON_AFTER_MINUTES * 60 * 1000) },
	};
	const [items, total, value] = await Promise.all([
		CheckoutAttempt.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
		CheckoutAttempt.countDocuments(filter),
		CheckoutAttempt.aggregate([
			{ $match: { ...filter, storeId: new mongoose.Types.ObjectId(String(storeId)) } },
			{ $group: { _id: null, sum: { $sum: "$subtotal" } } },
		]),
	]);
	return { items, total, value: value[0]?.sum ?? 0 };
}

async function findAttempt(storeId, id) {
	const attempt = mongoose.isValidObjectId(id) ? await CheckoutAttempt.findOne({ _id: id, storeId }) : null;
	if (!attempt) throw new AppError(404, "Cart not found");
	return attempt;
}

export async function markReminded(storeId, id) {
	const attempt = await findAttempt(storeId, id);
	attempt.remindedAt = new Date();
	await attempt.save();
	return attempt;
}

export async function dismissAttempt(storeId, id) {
	const attempt = await findAttempt(storeId, id);
	attempt.dismissed = true;
	await attempt.save();
}
