import mongoose from "mongoose";
import { env } from "../config/env.js";

export function notFound(req, res) {
	res.status(404).json({
		error: { message: `Route not found: ${req.method} ${req.originalUrl}` },
	});
}

// Database errors caused by bad input are the client's fault, not a server crash.
function statusFor(err) {
	if (err.status || err.statusCode) return err.status || err.statusCode;
	if (err instanceof mongoose.Error.ValidationError) return 400;
	if (err instanceof mongoose.Error.CastError) return 400;
	if (err.code === 11000) return 409;
	if (err.type === "entity.parse.failed") return 400; // malformed JSON body
	return 500;
}

function messageFor(err, status) {
	if (status === 500) {
		return env.NODE_ENV === "production" ? "Internal server error" : err.message;
	}
	if (err instanceof mongoose.Error.ValidationError) {
		const first = Object.values(err.errors)[0];
		return first?.message ?? "Validation failed";
	}
	if (err instanceof mongoose.Error.CastError) return `Invalid ${err.path}`;
	if (err.code === 11000) return "This value is already in use";
	if (err.type === "entity.parse.failed") return "Request body is not valid JSON";
	return err.message;
}

// Express recognises error handlers by their 4 arguments.
export function errorHandler(err, req, res, _next) {
	const status = statusFor(err);
	if (status >= 500) req.log?.error({ err }, "request failed");
	else req.log?.warn({ err: { message: err.message } }, "request rejected");

	const error = { message: messageFor(err, status) };
	// AppErrors may carry per-item details (e.g. which cart products are out of stock).
	if (status < 500 && Array.isArray(err.details)) error.details = err.details;
	// Plan locks (accessService): which rule stopped it, and which plan unlocks it.
	if (status < 500 && typeof err.code === "string") error.code = err.code;
	if (status < 500 && err.requiredPlan !== undefined) error.requiredPlan = err.requiredPlan;
	res.status(status).json({ error });
}
