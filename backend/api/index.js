import app from "../src/app.js";
import { prepare } from "../src/startup.js";
import { logger } from "../src/config/logger.js";

// Vercel serverless entry: every request comes here (see vercel.json).
export default async function handler(req, res) {
	try {
		await prepare();
	} catch (err) {
		logger.error({ err }, "startup failed (check MONGODB_URI and Atlas Network Access)");
		res.statusCode = 503;
		res.setHeader("Content-Type", "application/json");
		res.end(JSON.stringify({ error: { message: "Service is starting, please try again" } }));
		return;
	}
	return app(req, res);
}
