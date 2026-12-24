import { Router } from "express";
import mongoose from "mongoose";

const router = Router();

const DB_STATES = {
	0: "disconnected",
	1: "connected",
	2: "connecting",
	3: "disconnecting",
};

router.get("/", (_req, res) => {
	const db = DB_STATES[mongoose.connection.readyState] ?? "unknown";
	const healthy = db === "connected";

	res.status(healthy ? 200 : 503).json({
		status: healthy ? "ok" : "degraded",
		db,
		uptimeSeconds: Math.round(process.uptime()),
	});
});

export default router;
