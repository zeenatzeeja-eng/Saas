import { User } from "../models/User.js";
import { COOKIE_NAME, verifyToken } from "../utils/token.js";
import { sessionIsStale } from "../services/passwordResetService.js";

const deny = (res, status, message) =>
	res.status(status).json({ error: { message } });

export async function authenticate(req, res, next) {
	const token = req.cookies?.[COOKIE_NAME];
	if (!token) return deny(res, 401, "Not authenticated");

	let payload;
	try {
		payload = verifyToken(token);
	} catch {
		return deny(res, 401, "Invalid or expired session");
	}

	// Always read the user fresh: block, role and storeId changes apply immediately.
	const user = await User.findById(payload.userId);
	if (!user) return deny(res, 401, "Invalid or expired session");
	// Password was reset after this session started: sign it out.
	if (sessionIsStale(user, payload.iat)) return deny(res, 401, "Your password was changed. Please log in again.");
	if (user.status === "blocked") return deny(res, 403, "Account is blocked");

	req.user = user;
	next();
}
