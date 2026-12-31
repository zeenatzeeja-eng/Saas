import { FEATURE_KEYS } from "../config/plans.js";
import { z } from "zod";

const optionalPhone = z
	.string()
	.trim()
	.max(20)
	.transform((v) => v.replace(/[\s\-()]/g, ""))
	.refine((v) => v === "" || /^\+?\d{10,15}$/.test(v), "Enter a valid phone number");

export const settingsSchema = z.object({
	name: z.string().trim().min(2).max(80),
	contact: z.object({
		phone: optionalPhone.default(""),
		whatsapp: optionalPhone.default(""),
		email: z.union([z.literal(""), z.string().trim().toLowerCase().email().max(254)]).default(""),
		address: z.string().trim().max(200).default(""),
		city: z.string().trim().max(60).default(""),
	}),
	payments: z.object({ cod: z.boolean(), card: z.boolean() }),
	returnDays: z.coerce.number().int().min(0).max(60),
});

export const customerRegisterSchema = z.object({
	name: z.string().trim().min(2).max(80),
	email: z.string().trim().toLowerCase().email().max(254),
	password: z.string().min(8).max(72),
});

export const customerLoginSchema = z.object({
	email: z.string().trim().toLowerCase().email().max(254),
	password: z.string().min(1).max(72),
});

export const brandingSchema = z.object({ hidePoweredBy: z.boolean() });

// Only the IDs, in their exact formats, so nothing but an ID can reach the storefront page.
export const trackingSchema = z.object({
	metaPixelId: z
		.string()
		.trim()
		.refine((v) => v === "" || /^\d{10,20}$/.test(v), "A Facebook Pixel ID is 10 to 20 digits"),
	gaMeasurementId: z
		.string()
		.trim()
		.toUpperCase()
		.refine((v) => v === "" || /^G-[A-Z0-9]{4,15}$/.test(v), "A Google Analytics ID looks like G-XXXXXXXXXX"),
});

export const adminStoreStatusSchema = z.object({ status: z.enum(["active", "suspended"]) });
export const adminStorePlanSchema = z.object({ plan: z.string().trim().min(1).max(20) });
// Partial update of a plan's rules. Prices in paisa; maxProducts null = unlimited.
export const adminPlanSchema = z
	.object({
		name: z.string().trim().min(2).max(40).optional(),
		priceMonthly: z.number().int().min(0).max(100_000_000).optional(),
		trialDays: z.number().int().min(0).max(90).optional(),
		limits: z
			.object({
				maxProducts: z.number().int().min(0).max(100000).nullable().optional(),
				aiCredits: z.number().int().min(0).max(100000).optional(),
				staffSeats: z.number().int().min(0).max(100).optional(),
			})
			.strict()
			.optional(),
		features: z
			.object(Object.fromEntries(FEATURE_KEYS.map((k) => [k, z.boolean().optional()])))
			.strict()
			.optional(),
	})
	.strict();

export const attributesSchema = z.object({
	attributes: z
		.array(
			z.object({
				name: z.string().trim().min(1).max(30),
				values: z.array(z.string().trim().min(1).max(30)).min(1).max(20)
					.transform((v) => [...new Set(v)]),
			}),
		)
		.max(20),
});

export const postSchema = z.object({
	title: z.string().trim().min(2).max(120),
	slug: z.string().trim().max(80).optional().default(""),
	excerpt: z.string().trim().max(300).optional().default(""),
	content: z.string().max(60000).optional().default(""),
	coverImage: z
		.union([z.literal(""), z.null(), z.string().trim().url().max(500).refine((u) => u.startsWith("https://"), "Cover image must be https")])
		.optional()
		.transform((v) => v || null),
	published: z.boolean().default(false),
});

export const bulkSchema = z.object({
	rows: z
		.array(z.record(z.string(), z.union([z.string().max(5000), z.number(), z.boolean(), z.null()])))
		.min(1, "The file has no products")
		.max(200, "Import at most 200 products at a time"),
});
