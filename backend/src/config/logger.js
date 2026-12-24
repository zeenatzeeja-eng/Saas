import pino from "pino";
import { env } from "./env.js";

export const logger = pino({
	level: env.NODE_ENV === "test" ? "silent" : "info",
	// Login cookies and the proxy secret must never reach the logs.
	redact: {
		paths: [
			"req.headers.cookie",
			"req.headers.authorization",
			'req.headers["x-proxy-secret"]',
			'res.headers["set-cookie"]',
		],
		censor: "[hidden]",
	},
});
