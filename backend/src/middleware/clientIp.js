import { createHash, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { env } from "../config/env.js";

const digest = (v) => createHash("sha256").update(String(v)).digest();

// Behind the frontend proxy every request comes from a Vercel server, so
// req.ip would be the same for many visitors and rate limits would be shared.
// The frontend sends the visitor's IP in x-client-ip together with
// PROXY_SECRET; only then is it used as req.ip. Without the secret the header
// is ignored, so a visitor cannot fake their IP.
export function trustedClientIp(req, res, next) {
	const ip = req.get("x-client-ip");
	const secret = req.get("x-proxy-secret");
	if (env.PROXY_SECRET && ip && secret && isIP(ip) && timingSafeEqual(digest(secret), digest(env.PROXY_SECRET))) {
		Object.defineProperty(req, "ip", { value: ip, configurable: true });
	}
	next();
}
