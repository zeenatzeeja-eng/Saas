import mongoose from "mongoose";
import { starterHome } from "../validators/home.js";
import { THEME_KEYS, DEFAULT_THEME } from "../validators/theme.js";

const storeSchema = new mongoose.Schema(
	{
		name: { type: String, required: true, trim: true, maxlength: 80 },
		slug: {
			type: String,
			required: true,
			unique: true,
			lowercase: true,
			trim: true,
		},
		// unique: one seller owns one store (the database enforces this)
		ownerId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "SaasUser",
			required: true,
			unique: true,
		},
		planId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "SaasPlan",
			required: true,
		},
		status: { type: String, enum: ["active", "suspended"], default: "active" },
		// Premium (Pro and Business): hide the "Powered by" badge in the store footer.
		branding: {
			hidePoweredBy: { type: Boolean, default: false },
		},
		// AI credits used this month (month = "YYYY-MM", UTC). A new month starts from 0.
		aiUsage: {
			month: { type: String, default: "" },
			used: { type: Number, min: 0, default: 0 },
		},
		// Premium: tracking IDs only (never script code). Checked by validators/settings.js.
		tracking: {
			metaPixelId: { type: String, trim: true, default: "" },
			gaMeasurementId: { type: String, trim: true, default: "" },
		},
		// Plan ki payment ki halat (docs/premium-plans.md). Free stores "active" rehte hain.
		// Stripe ids are never sent to the browser.
		subscription: {
			status: {
				type: String,
				enum: ["active", "trialing", "past_due", "expired"],
				default: "active",
			},
			provider: { type: String, enum: ["none", "stripe", "manual"], default: "none" },
			// End of the paid or trial period; null = no end (Free).
			currentPeriodEnd: { type: Date, default: null },
			trialUsed: { type: Boolean, default: false },
			stripeCustomerId: { type: String, default: null },
			stripeSubscriptionId: { type: String, default: null },
		},

		// Appearance: banners shown on the storefront (max 8).
		banners: {
			type: [
				{
					_id: false,
					image: { type: String, required: true },
					device: {
						type: String,
						enum: ["Desktop", "Mobile"],
						default: "Desktop",
					},
					link: { type: String, trim: true, maxlength: 200, default: "" },
					show: { type: Boolean, default: true },
					// Optional text shown over the image.
					title: { type: String, trim: true, maxlength: 80, default: "" },
					text: { type: String, trim: true, maxlength: 160, default: "" },
					buttonLabel: { type: String, trim: true, maxlength: 30, default: "" },
				},
			],
			default: [],
			validate: {
				validator: (arr) => arr.length <= 8,
				message: "A store can have at most 8 banners",
			},
		},

		// Appearance: custom pages with HTML content (sanitized before saving).
		pages: {
			type: [
				{
					_id: false,
					title: { type: String, required: true, trim: true, maxlength: 80 },
					slug: {
						type: String,
						required: true,
						trim: true,
						lowercase: true,
						maxlength: 80,
					},
					content: { type: String, default: "", maxlength: 20000 },
					showInHeader: { type: Boolean, default: false },
					showInFooter: { type: Boolean, default: false },
					published: { type: Boolean, default: true },
				},
			],
			default: [],
		},

		// Appearance: header and footer navigation links.
		// Header and footer navigation. Each item links to a page, category, product,
		// a custom URL, or nothing (label only).
		menus: {
			header: {
				type: [
					{
						_id: false,
						label: { type: String, trim: true, maxlength: 40, default: "" },
						targetType: {
							type: String,
							enum: ["page", "category", "product", "custom", "none"],
							default: "none",
						},
						// Page slug, category slug or product id. Empty for custom and none.
						targetRef: { type: String, trim: true, maxlength: 80, default: "" },
						// Only used when targetType is "custom".
						url: { type: String, trim: true, maxlength: 200, default: "" },
					},
				],
				default: [],
			},
			footer: {
				type: [
					{
						_id: false,
						label: { type: String, trim: true, maxlength: 40, default: "" },
						targetType: {
							type: String,
							enum: ["page", "category", "product", "custom", "none"],
							default: "none",
						},
						targetRef: { type: String, trim: true, maxlength: 80, default: "" },
						url: { type: String, trim: true, maxlength: 200, default: "" },
					},
				],
				default: [],
			},
		},

		// Shown on the storefront, invoices and order pages.
		logo: { type: String, default: null },
		logoPublicId: { type: String, default: null, select: false },
		contact: {
			phone: { type: String, trim: true, maxlength: 20, default: "" },
			whatsapp: { type: String, trim: true, maxlength: 20, default: "" },
			email: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
			address: { type: String, trim: true, maxlength: 200, default: "" },
			city: { type: String, trim: true, maxlength: 60, default: "" },
		},
		// Which payment methods customers may choose at checkout.
		payments: {
			cod: { type: Boolean, default: true },
			card: { type: Boolean, default: false },
		},
		// Saved option presets (e.g. Shade: Ruby, Nude) reused when adding product variants.
		attributes: {
			type: [{ _id: false, name: String, values: [String] }],
			default: [],
			validate: { validator: (a) => a.length <= 20, message: "At most 20 attributes" },
		},
		// Customers can request a return this many days after delivery (0 = returns off).
		returnDays: { type: Number, min: 0, max: 60, default: 7 },

		// Last order number used; the next order gets orderSeq + 1 (first order: 1001).
		orderSeq: { type: Number, default: 1000 },

		// Delivery charge in paisa. freeOver: orders at or above this subtotal ship free (null = never).
		delivery: {
			fee: {
				type: Number,
				default: 0,
				min: 0,
				validate: { validator: Number.isInteger, message: "Delivery fee must be whole paisa" },
			},
			freeOver: { type: Number, default: null, min: 0 },
		},

		// Storefront look: a preset plus an optional brand color override.
		theme: {
			key: { type: String, enum: THEME_KEYS, default: DEFAULT_THEME },
			primaryColor: {
				type: String,
				default: null,
				match: [/^#[0-9a-f]{6}$/, "Brand color must look like #a1b2c3"],
			},
		},

		// Home page layout { announcement, sections[] } checked by validators/home.js.
		// home is what shoppers see; homeDraft holds unpublished changes (null = none).
		home: { type: mongoose.Schema.Types.Mixed, default: () => starterHome() },
		homeDraft: { type: mongoose.Schema.Types.Mixed, default: null },
	},
	{ timestamps: true },
);

export const Store = mongoose.model("SaasStore", storeSchema);
