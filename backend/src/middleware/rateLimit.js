import { setInterval } from "node:timers";
import { env } from "../config/env.js";

// Small fixed-window limiter kept in memory. Good for one server process;
// with several instances, move the counters to a shared store such as Redis.
export function rateLimit({
	windowMs,
	max,
	key,
	message,
	enabled = env.NODE_ENV !== "test",
}) {
	const hits = new Map(); // key -> { count, resetAt }

	// Old entries are removed now and then, so the map cannot grow forever.
	const sweep = setInterval(() => {
		const now = Date.now();
		for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
	}, windowMs);
	sweep.unref();

	return function limit(req, res, next) {
		if (!enabled) return next();
		const id = key(req);
		const now = Date.now();
		let entry = hits.get(id);
		if (!entry || entry.resetAt <= now) {
			entry = { count: 0, resetAt: now + windowMs };
			hits.set(id, entry);
		}
		entry.count += 1;
		if (entry.count > max) {
			res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
			return res.status(429).json({ error: { message } });
		}
		next();
	};
}

const MINUTE = 60 * 1000;

// Per IP and email: stops password guessing on one account.
export const loginLimiter = rateLimit({
	windowMs: 15 * MINUTE,
	max: 10,
	key: (req) => `${req.ip}|${String(req.body?.email ?? "").toLowerCase()}`,
	message: "Too many login attempts. Please wait 15 minutes and try again.",
});

// Per IP and email: stops reset-email spam to one address.
export const forgotLimiter = rateLimit({
	windowMs: 60 * MINUTE,
	max: 5,
	key: (req) => `${req.ip}|${String(req.body?.email ?? "").toLowerCase()}`,
	message: "Too many reset requests. Please wait an hour and try again.",
});

// Per IP: stops guessing reset tokens.
export const resetLimiter = rateLimit({
	windowMs: 15 * MINUTE,
	max: 20,
	key: (req) => req.ip,
	message: "Too many attempts. Please try again later.",
});

// Per seller: each AI request costs money.
export const aiLimiter = rateLimit({
	windowMs: 60 * MINUTE,
	max: 15,
	key: (req) => String(req.user?._id ?? req.ip),
	message: "You have asked for many name ideas. Please wait a while and try again.",
});

// AI product descriptions: monthly credits are the real limit; this stops bursts.
export const aiWriteLimiter = rateLimit({
	windowMs: 60 * MINUTE,
	max: 40,
	key: (req) => String(req.user?._id ?? req.ip),
	message: "You have asked AI to write many times. Please wait a while and try again.",
});

export const registerLimiter = rateLimit({
	windowMs: 60 * MINUTE,
	max: 10,
	key: (req) => req.ip,
	message: "Too many sign-ups from this network. Please try again later.",
});

// Per store: every upload costs Cloudinary storage.
export const bannerUploadLimiter = rateLimit({
	windowMs: 60 * MINUTE,
	max: 30,
	key: (req) => String(req.user?.storeId),
	message: "Too many banner uploads. Please try again later.",
});

// Per IP: stops fake orders that would lock up a store's stock.
export const checkoutLimiter = rateLimit({
	windowMs: 15 * MINUTE,
	max: 10,
	key: (req) => req.ip,
	message: "Too many orders from this network. Please try again in a few minutes.",
});

// Per IP: checkout typing saves a cart now and then; this only stops floods.
export const trackLimiter = rateLimit({
	windowMs: 15 * MINUTE,
	max: 60,
	key: (req) => req.ip,
	message: "Too many requests. Please slow down.",
});
