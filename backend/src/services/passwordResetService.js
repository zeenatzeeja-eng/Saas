import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../config/logger.js";
import { buttonEmail, sendEmail } from "./emailService.js";

const TOKEN_MINUTES = 30;
const BCRYPT_COST = 12;

const hash = (token) => createHash("sha256").update(token).digest("hex");

// Creates a reset token and emails the link. Silent when the email is unknown or
// blocked, so the response never reveals which emails have accounts.
// scope: "platform" for sellers/super admin, "store:<id>" for a store's shoppers.
export async function requestReset({ email, scope, buildUrl, brand }) {
	const user = await User.findOne({ emailScope: scope, email, status: "active" });
	if (!user) return;
	const token = randomBytes(32).toString("hex");
	user.resetTokenHash = hash(token);
	user.resetTokenExpires = new Date(Date.now() + TOKEN_MINUTES * 60 * 1000);
	await user.save();

	const { html, text } = buttonEmail({
		heading: "Reset your password",
		intro: `Hi ${user.name}, we received a request to reset the password for your ${brand} account. The link works once and expires in ${TOKEN_MINUTES} minutes.`,
		buttonText: "Choose a new password",
		url: buildUrl(token),
		footer: "If you did not ask for this, ignore this email. Your password stays the same.",
	});
	await sendEmail({ to: user.email, subject: `Reset your ${brand} password`, html, text });
	logger.info({ userId: user._id }, "password reset requested");
}

// Sets the new password if the token is valid, unused and not expired.
// Clearing the token makes the link single-use; passwordChangedAt signs out old sessions.
export async function resetPassword({ token, password, scope }) {
	const user = await User.findOne({
		emailScope: scope,
		resetTokenHash: hash(token),
		resetTokenExpires: { $gt: new Date() },
	}).select("+resetTokenHash +resetTokenExpires");
	if (!user) throw new AppError(400, "This reset link is invalid or has expired. Please request a new one.");

	user.passwordHash = await bcrypt.hash(password, BCRYPT_COST);
	user.resetTokenHash = null;
	user.resetTokenExpires = null;
	user.passwordChangedAt = new Date();
	await user.save();
	logger.info({ userId: user._id }, "password reset completed");
	return user;
}

// True when a session token was issued before the last password change.
export function sessionIsStale(user, issuedAtSeconds) {
	if (!user.passwordChangedAt) return false;
	return Math.floor(user.passwordChangedAt.getTime() / 1000) > issuedAtSeconds;
}
