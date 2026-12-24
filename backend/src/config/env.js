import "dotenv/config";

export const env = {
	NODE_ENV: process.env.NODE_ENV || "development",
	PORT: Number(process.env.PORT) || 5000,
	MONGODB_URI: process.env.MONGODB_URI,
	CLIENT_URL: process.env.CLIENT_URL || "http://localhost:3000",
	JWT_SECRET: process.env.JWT_SECRET,
	JWT_EXPIRES_DAYS: Number(process.env.JWT_EXPIRES_DAYS) || 30,
	SUPER_ADMIN_EMAIL: process.env.SUPER_ADMIN_EMAIL,
	SUPER_ADMIN_PASSWORD: process.env.SUPER_ADMIN_PASSWORD,
	CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
	CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
	CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
	// Set to the number of proxies in front of the API (e.g. 1 on Render/Heroku),
	// so rate limits see the real client IP. Empty = no proxy.
	TRUST_PROXY: process.env.TRUST_PROXY,
	// Shared with the frontend: its proxy sends the visitor's IP in x-client-ip,
	// signed with this value. Empty = the header is ignored.
	PROXY_SECRET: process.env.PROXY_SECRET,
	// AI store name ideas. Gemini (free tier) is used when GEMINI_API_KEY is set;
	// otherwise Claude when ANTHROPIC_API_KEY is set; otherwise AI is off.
	GEMINI_API_KEY: process.env.GEMINI_API_KEY,
	// Flash-Lite first: Google's fastest free model, and less often overloaded.
	GEMINI_MODEL: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
	// Tried in order when the main model is busy or out of free quota.
	GEMINI_FALLBACK_MODELS: process.env.GEMINI_FALLBACK_MODELS ?? "gemini-3.8-flash,gemini-3.6-flash",
	ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
	// Name used in platform emails (seller password reset).
	APP_NAME: process.env.APP_NAME || "Glowstore",
	// Email via SMTP (e.g. Gmail with an App Password). Used first when SMTP_HOST/USER/PASS are set.
	SMTP_HOST: process.env.SMTP_HOST,
	SMTP_PORT: Number(process.env.SMTP_PORT) || 465,
	SMTP_USER: process.env.SMTP_USER,
	SMTP_PASS: process.env.SMTP_PASS,
	// Email (Resend). Without SMTP or RESEND_API_KEY, emails are written to the server log instead.
	RESEND_API_KEY: process.env.RESEND_API_KEY,
	EMAIL_FROM: process.env.EMAIL_FROM || "onboarding@resend.dev",
	// Stripe test-mode keys (sk_test_..., whsec_...). Card payments are off without them.
	STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
	STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
	// Public key for the card form in the browser (safe to share).
	STRIPE_PUBLISHABLE_KEY: process.env.STRIPE_PUBLISHABLE_KEY || process.env.STRIPE_PUBLISH_KEY,
	// Storefront base URL for Stripe return links; defaults to CLIENT_URL.
	STOREFRONT_URL: process.env.STOREFRONT_URL || process.env.CLIENT_URL || "http://localhost:3000",
};

const DEFAULT_REQUIRED = ["MONGODB_URI", "JWT_SECRET"];

export function assertEnv(required = DEFAULT_REQUIRED) {
	const missing = required.filter((key) => !env[key]);
	if (missing.length > 0) {
		throw new Error(
			`Missing required environment variables: ${missing.join(", ")}`,
		);
	}
	if (required.includes("JWT_SECRET") && env.JWT_SECRET.length < 32) {
		throw new Error("JWT_SECRET must be at least 32 characters");
	}
}
