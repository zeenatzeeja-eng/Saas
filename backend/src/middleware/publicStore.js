import jwt from "jsonwebtoken";
import { Store } from "../models/Store.js";
import { User } from "../models/User.js";
import { env } from "../config/env.js";
import { customerCookieName } from "../utils/token.js";
import { sessionIsStale } from "../services/passwordResetService.js";

// Loads the active store from :slug into req.store (404 when missing or suspended).
export async function loadPublicStore(req, res, next) {
	const store = await Store.findOne({ slug: String(req.params.slug).toLowerCase(), status: "active" });
	if (!store) return res.status(404).json({ error: { message: "Store not found" } });
	req.store = store;
	next();
}

// Reads this store's shopper cookie into req.customer (null when not logged in).
export async function loadCustomer(req, res, next) {
	req.customer = null;
	const token = req.cookies?.[customerCookieName(req.store._id)];
	if (token) {
		try {
			const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
			if (payload.kind === "customer" && payload.storeId === String(req.store._id)) {
				const user = await User.findOne({
					_id: payload.userId,
					role: "customer",
					storeId: req.store._id,
					status: "active",
				});
				req.customer = user && !sessionIsStale(user, payload.iat) ? user : null;
			}
		} catch {
			// expired or forged token: treat as logged out
		}
	}
	next();
}

export function requireCustomer(req, res, next) {
	if (!req.customer) return res.status(401).json({ error: { message: "Please log in" } });
	next();
}
