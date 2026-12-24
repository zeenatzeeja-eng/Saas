import { Store } from "../models/Store.js";
import { User } from "../models/User.js";

// Checks that the logged-in seller's store really exists in the database.
// If the store was deleted, the stale storeId is removed from the user.
export async function requireStore(req, res, next) {
	try {
		if (!req.user.storeId) {
			return res
				.status(409)
				.json({ error: { message: "Create your store first" } });
		}

		const store = await Store.findOne({
			_id: req.user.storeId,
			ownerId: req.user._id,
		}).select("status");

		if (!store) {
			await User.updateOne({ _id: req.user._id }, { $unset: { storeId: "" } });
			return res
				.status(409)
				.json({ error: { message: "Create your store first" } });
		}

		// A suspended store is fully locked: no seller API works until it is reactivated.
		if (store.status === "suspended") {
			return res.status(403).json({
				error: {
					message: "Your store is suspended. Please contact support.",
					code: "STORE_SUSPENDED",
				},
			});
		}

		next();
	} catch (err) {
		next(err);
	}
}
