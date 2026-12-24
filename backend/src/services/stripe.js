import Stripe from "stripe";
import { env } from "../config/env.js";

// One platform Stripe account (test mode keys for this project).
// Tests replace the client with setStripeClient() so they never call Stripe.
let client = null;
// Under tests the real key from .env is ignored, so a test can never reach Stripe.
const secretKey = env.NODE_ENV === "test" ? null : env.STRIPE_SECRET_KEY;

export function stripeEnabled() {
	return Boolean(client || secretKey);
}

export function getStripe() {
	if (!client && secretKey) client = new Stripe(secretKey);
	return client;
}

export function setStripeClient(fake) {
	client = fake;
}
