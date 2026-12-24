import Stripe from "stripe";
import { env } from "../config/env.js";

// One platform Stripe account (test mode keys for this project).
// Tests replace the client with setStripeClient() so they never call Stripe.
let client = null;

export function stripeEnabled() {
	return Boolean(client || env.STRIPE_SECRET_KEY);
}

export function getStripe() {
	if (!client && env.STRIPE_SECRET_KEY) client = new Stripe(env.STRIPE_SECRET_KEY);
	return client;
}

export function setStripeClient(fake) {
	client = fake;
}
