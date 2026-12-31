import mongoose from "mongoose";
import { FEATURE_KEYS, PLAN_KEYS } from "../config/plans.js";

// Har feature ek on/off switch, default band.
const featureFields = Object.fromEntries(
	FEATURE_KEYS.map((k) => [k, { type: Boolean, default: false }]),
);

const planSchema = new mongoose.Schema(
	{
		key: { type: String, required: true, unique: true, enum: PLAN_KEYS },
		name: { type: String, required: true, trim: true },
		sortOrder: { type: Number, default: 0 },
		// Monthly price in paisa, like product prices (Rs 2,500 = 250000).
		priceMonthly: { type: Number, min: 0, default: 0 },
		trialDays: { type: Number, min: 0, max: 90, default: 0 },
		limits: {
			// null = unlimited (Business).
			maxProducts: { type: Number, min: 0, default: 20 },
			aiCredits: { type: Number, min: 0, default: 0 },
			staffSeats: { type: Number, min: 0, default: 0 },
		},
		features: featureFields,
		// Stripe product for this plan, made the first time someone subscribes (server only).
		stripeProductId: { type: String, default: null },
	},
	{ timestamps: true },
);

export const Plan = mongoose.model("SaasPlan", planSchema);
