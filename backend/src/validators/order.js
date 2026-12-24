import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid product");

export const MAX_CART_LINES = 30;
export const MAX_QUANTITY = 20;

export const cartSchema = z
	.array(
		z.object({
			productId: objectId,
			variantId: z.union([objectId, z.null()]).optional().transform((v) => v ?? null),
			quantity: z.coerce.number().int().min(1).max(MAX_QUANTITY),
		}),
	)
	.min(1, "Your cart is empty")
	.max(MAX_CART_LINES, `At most ${MAX_CART_LINES} different products per order`);

// Spaces, dashes and brackets are removed; 10 to 15 digits, optional leading +.
const phone = z
	.string()
	.trim()
	.transform((v) => v.replace(/[\s\-()]/g, ""))
	.refine((v) => /^\+?\d{10,15}$/.test(v), "Enter a valid phone number, e.g. 03001234567");

const customerSchema = z.object({
	name: z.string().trim().min(2, "Enter your full name").max(80),
	phone,
	email: z
		.union([z.literal(""), z.string().trim().toLowerCase().email("Enter a valid email").max(254)])
		.optional()
		.transform((v) => v || null),
	address: z.string().trim().min(5, "Enter your full address").max(200),
	city: z.string().trim().min(2, "Enter your city").max(60),
	notes: z.string().trim().max(300).optional().default(""),
});

const cartToken = z.string().regex(/^[a-zA-Z0-9_-]{16,64}$/, "Invalid cart");

const couponCode = z.string().trim().max(30).optional();

export const checkoutSchema = z.object({
	couponCode,
	items: cartSchema,
	customer: customerSchema,
	paymentMethod: z.enum(["cod", "card"]).default("cod"),
	cartToken: cartToken.optional(),
});

// Saved while the shopper types at checkout (for abandoned cart follow-up).
export const trackSchema = z
	.object({
		cartToken,
		items: cartSchema,
		customer: z.object({
			name: z.string().trim().max(80).optional().default(""),
			phone: z
				.string()
				.trim()
				.max(20)
				.optional()
				.default("")
				.transform((v) => v.replace(/[\s\-()]/g, "")),
			email: z.string().trim().toLowerCase().max(254).optional().default(""),
		}),
	})
	.refine(
		(d) => /^\+?\d{10,15}$/.test(d.customer.phone) || /^\S+@\S+\.\S+$/.test(d.customer.email),
		"A phone number or email is needed",
	);

export const manualOrderSchema = z.object({
	items: cartSchema,
	customer: customerSchema,
	paid: z.boolean().default(false),
	deliveryFee: z.coerce.number().int().min(0).max(10_000_000).nullable().optional(),
	note: z.string().trim().max(200).optional().default(""),
});

export const returnRequestSchema = z.object({
	reason: z.string().trim().min(5, "Tell the store why you are returning this order").max(500),
});

export const returnUpdateSchema = z.object({
	status: z.enum(["approved", "rejected", "received", "refunded"]),
	note: z.string().trim().max(300).optional(),
	refundAmount: z.coerce.number().int().min(1).optional(),
});

export const quoteSchema = z.object({ items: cartSchema, couponCode });

export const statusUpdateSchema = z.object({
	status: z.enum(["accepted", "shipped", "delivered", "cancelled"]),
	note: z.string().trim().max(200).optional().default(""),
});

export const deliverySchema = z.object({
	fee: z.coerce.number().int().min(0).max(10_000_000),
	freeOver: z.union([z.null(), z.coerce.number().int().min(0).max(1_000_000_000)]),
});

const optionalDate = z
	.union([z.literal(""), z.null(), z.coerce.date()])
	.optional()
	.transform((v) => v || null);

export const couponSchema = z.object({
	code: z
		.string()
		.trim()
		.toUpperCase()
		.regex(/^[A-Z0-9_-]{3,30}$/, "Code: 3 to 30 letters, numbers, - or _"),
	type: z.enum(["percent", "fixed", "free_delivery"]),
	value: z.coerce.number().int().min(0).max(1_000_000_000).default(0),
	minSubtotal: z.coerce.number().int().min(0).max(1_000_000_000).default(0),
	maxUses: z.union([z.null(), z.coerce.number().int().min(1).max(1_000_000)]).default(null),
	startsAt: optionalDate,
	endsAt: optionalDate,
	isActive: z.boolean().default(true),
});
