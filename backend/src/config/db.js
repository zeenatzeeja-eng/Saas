import mongoose from "mongoose";
import { logger } from "./logger.js";

export async function connectDB(uri) {
	mongoose.set("strictQuery", true);
	await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
	logger.info("MongoDB connected");
}

export async function disconnectDB() {
	await mongoose.connection.close();
	logger.info("MongoDB disconnected");
}
