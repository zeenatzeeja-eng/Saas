import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { signToken, setAuthCookie, clearAuthCookie } from "../utils/token.js";
import { requestReset, resetPassword as applyReset } from "../services/passwordResetService.js";
import { env } from "../config/env.js";

// Same answer whether or not the email exists, so accounts cannot be discovered.
export const RESET_SENT = "If an account exists for this email, we have sent a link to reset the password.";

const BCRYPT_COST = 12;
// Valid hash of a random string. Compared when the email is unknown, so timing does not reveal it.
const DUMMY_HASH =
	"$2b$12$eEnpmTEh.wB/o0IBVepPmudOoujIWe9jrpDkUlPe3LhIIeUNSIYum";

const publicUser = (user) => ({
	id: user._id,
	name: user.name,
	email: user.email,
	role: user.role,
	storeId: user.storeId,
	status: user.status,
});

export async function register(req, res) {
	const { name, email, password } = req.body;

	const exists = await User.exists({ emailScope: "platform", email });
	if (exists)
		return res
			.status(409)
			.json({ error: { message: "Email already registered" } });

	const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
	let user;
	try {
		// Role is fixed here. It is never taken from the request.
		user = await User.create({
			name,
			email,
			passwordHash,
			role: "store_admin",
		});
	} catch (err) {
		// Two requests with the same email at once: the unique index stops the second one.
		if (err.code === 11000) {
			return res
				.status(409)
				.json({ error: { message: "Email already registered" } });
		}
		throw err;
	}

	setAuthCookie(res, signToken(user._id));
	req.log.info({ userId: user._id }, "seller registered");
	res.status(201).json({ user: publicUser(user) });
}

export async function login(req, res) {
	const { email, password } = req.body;

	const user = await User.findOne({ emailScope: "platform", email }).select(
		"+passwordHash",
	);
	const passwordOk = await bcrypt.compare(
		password,
		user ? user.passwordHash : DUMMY_HASH,
	);

	if (!user || !passwordOk) {
		req.log.warn("login failed");
		return res
			.status(401)
			.json({ error: { message: "Invalid email or password" } });
	}
	if (user.status === "blocked") {
		return res.status(403).json({ error: { message: "Account is blocked" } });
	}

	setAuthCookie(res, signToken(user._id));
	res.json({ user: publicUser(user) });
}

export function logout(_req, res) {
	clearAuthCookie(res);
	res.json({ message: "Logged out" });
}

export function me(req, res) {
	res.json({
		user: publicUser(req.user),
		// A seller without a store must finish onboarding first.
		needsOnboarding: req.user.role === "store_admin" && !req.user.storeId,
	});
}

// Sellers and the super admin share the platform login.
export async function forgotPassword(req, res) {
	await requestReset({
		email: req.body.email,
		scope: "platform",
		brand: env.APP_NAME,
		buildUrl: (token) => `${env.CLIENT_URL.replace(/\/$/, "")}/reset-password?token=${token}`,
	});
	res.json({ message: RESET_SENT });
}

export async function resetPassword(req, res) {
	await applyReset({ token: req.body.token, password: req.body.password, scope: "platform" });
	res.json({ message: "Your password has been changed. Please log in." });
}
