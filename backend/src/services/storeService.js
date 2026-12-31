import mongoose from "mongoose";
import { Plan } from "../models/Plan.js";
import { Store } from "../models/Store.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { buildSlug } from "../utils/slug.js";
import { currentPlan } from "./accessService.js";

const MAX_SLUG_ATTEMPTS = 5;

// Which unique field caused an E11000 error: "slug", "ownerId" or null.
function duplicateField(err) {
	if (err.code !== 11000) return null;
	const key = Object.keys(err.keyPattern ?? {})[0];
	if (key) return key;
	if (String(err.message).includes("slug")) return "slug";
	if (String(err.message).includes("ownerId")) return "ownerId";
	return null;
}

// Store and user.storeId are written in one transaction: both are saved, or neither.
async function createInTransaction(user, name, plan, slug) {
	const session = await mongoose.startSession();
	try {
		let store;
		await session.withTransaction(async () => {
			const [created] = await Store.create(
				[{ name, slug, ownerId: user._id, planId: plan._id }],
				{ session },
			);
			// storeId: null in the filter means only the first request can link a store.
			const linked = await User.updateOne(
				{ _id: user._id, storeId: null },
				{ storeId: created._id },
				{ session },
			);
			if (linked.modifiedCount !== 1) {
				throw new AppError(409, "You already have a store");
			}
			store = created;
		});
		return store;
	} finally {
		await session.endSession();
	}
}

export async function createStoreForUser(user, name) {
	if (user.storeId) throw new AppError(409, "You already have a store");

	const plan = await Plan.findOne({ key: "free" });
	if (!plan) {
		throw new AppError(500, "Free plan is not set up. Run npm run seed:plans");
	}

	for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
		try {
			const store = await createInTransaction(
				user,
				name,
				plan,
				buildSlug(name),
			);
			return { store, plan };
		} catch (err) {
			const field = duplicateField(err);
			if (field === "slug") continue; // random digits collided, try again
			if (field === "ownerId")
				throw new AppError(409, "You already have a store");
			throw err;
		}
	}
	throw new AppError(
		500,
		"Could not create a unique store link, please try again",
	);
}

export async function findStoreForUser(user) {
	if (!user.storeId) return null;
	const store = await Store.findOne({
		_id: user.storeId,
		ownerId: user._id,
	}).populate("planId");
	if (!store) {
		// Store was deleted: clear the stale link so onboarding can run again.
		await User.updateOne({ _id: user._id }, { $unset: { storeId: "" } });
		return null;
	}
	// The plan that applies right now (an ended paid period falls back to Free).
	return { store, plan: await currentPlan(store) };
}
