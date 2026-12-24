import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { disconnectDB } from "./config/db.js";
import { prepare } from "./startup.js";

// Long-running server for npm run dev / npm start. On Vercel, api/index.js is used instead.
async function start() {
	await prepare();
	const server = app.listen(env.PORT, () => {
		logger.info(`API running on http://localhost:${env.PORT}`);
	});

	const shutdown = (signal) => {
		logger.info(`${signal} received, shutting down`);
		server.close(async () => {
			await disconnectDB();
			process.exit(0);
		});
	};
	process.on("SIGINT", () => shutdown("SIGINT"));
	process.on("SIGTERM", () => shutdown("SIGTERM"));
}

process.on("unhandledRejection", (reason) => {
	logger.error({ err: reason }, "unhandled promise rejection");
});

start().catch((err) => {
	logger.error({ err }, "failed to start server");
	process.exit(1);
});
