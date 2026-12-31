import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { pinoHttp } from "pino-http";
import { env } from "./config/env.js";
import { trustedClientIp } from "./middleware/clientIp.js";
import { logger } from "./config/logger.js";
import healthRoutes from "./routes/health.js";
import authRoutes from "./routes/auth.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";
import storeRoutes from "./routes/stores.js";
import categoryRoutes from "./routes/categories.js";
import productRoutes from "./routes/products.js";
import dashboardRoutes from "./routes/dashboard.js";
import orderRoutes from "./routes/orders.js";
import settingsRoutes from "./routes/settings.js";
import adminRoutes from "./routes/admin.js";
import couponRoutes from "./routes/coupons.js";
import contentRoutes from "./routes/content.js";
import billingRoutes from "./routes/billing.js";
import { stripeWebhook } from "./controllers/orderController.js";
import {
	sellerStorefrontRouter,
	publicStorefrontRouter,
} from "./routes/storefront.js";
const app = express();

if (env.TRUST_PROXY) {
	const hops = Number(env.TRUST_PROXY);
	app.set("trust proxy", Number.isInteger(hops) ? hops : env.TRUST_PROXY);
}

// Before anything that reads req.ip (rate limits, logs).
app.use(trustedClientIp);
app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
// Stripe needs the exact raw body to check its signature, so this route comes before express.json.
app.post("/api/webhooks/stripe", express.raw({ type: "application/json" }), stripeWebhook);
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
// clientIp: the address rate limits use. After deploying, check it differs per visitor
// (set TRUST_PROXY so it is the visitor's IP, not a proxy's).
app.use(pinoHttp({ logger, customProps: (req) => ({ clientIp: req.ip }) }));

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/stores", storeRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/coupons", couponRoutes);
app.use("/api/content", contentRoutes);
app.use("/api/billing", billingRoutes);
app.use("/api/storefront", sellerStorefrontRouter);
app.use("/api/public", publicStorefrontRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
