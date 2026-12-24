import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const COOKIE_NAME = "token";

const cookieOptions = () => ({
	httpOnly: true,
	sameSite: "lax",
	secure: env.NODE_ENV === "production",
});

export function signToken(userId) {
	return jwt.sign({ userId: String(userId) }, env.JWT_SECRET, {
		algorithm: "HS256",
		expiresIn: `${env.JWT_EXPIRES_DAYS}d`,
	});
}

export function verifyToken(token) {
	return jwt.verify(token, env.JWT_SECRET, { algorithms: ["HS256"] });
}

export function setAuthCookie(res, token) {
	res.cookie(COOKIE_NAME, token, {
		...cookieOptions(),
		maxAge: env.JWT_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
	});
}

export function clearAuthCookie(res) {
	res.clearCookie(COOKIE_NAME, cookieOptions());
}

// ---- Shopper (customer) sessions: one cookie per store, separate from the seller's. ----

export const customerCookieName = (storeId) => `ct_${storeId}`;

export function signCustomerToken(userId, storeId) {
	return jwt.sign(
		{ userId: String(userId), storeId: String(storeId), kind: "customer" },
		env.JWT_SECRET,
		{ algorithm: "HS256", expiresIn: `${env.JWT_EXPIRES_DAYS}d` },
	);
}

export function setCustomerCookie(res, storeId, token) {
	res.cookie(customerCookieName(storeId), token, {
		...cookieOptions(),
		maxAge: env.JWT_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
	});
}

export function clearCustomerCookie(res, storeId) {
	res.clearCookie(customerCookieName(storeId), cookieOptions());
}
