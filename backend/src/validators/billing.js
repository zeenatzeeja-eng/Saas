import { z } from "zod";
import { PLAN_KEYS } from "../config/plans.js";

export const choosePlanSchema = z.object({ plan: z.enum(PLAN_KEYS) });
export const syncCheckoutSchema = z.object({ sessionId: z.string().trim().regex(/^cs_[A-Za-z0-9_]+$/, "Invalid checkout").max(200) });

// Multipart form fields (the receipt image comes as the "image" file).
export const manualPaymentSchema = z.object({
	plan: z.enum(PLAN_KEYS),
	method: z.enum(["bank_transfer", "jazzcash", "easypaisa"]),
	reference: z.string().trim().min(3, "Enter the transaction ID from your receipt").max(80),
});

export const rejectPaymentSchema = z.object({
	reason: z.string().trim().min(3, "Tell the seller why").max(300),
});

export const manualSettingsSchema = z.object({
	enabled: z.boolean(),
	instructions: z.string().trim().max(2000),
});
