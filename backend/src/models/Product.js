import mongoose from "mongoose";

const imageSchema = new mongoose.Schema(
	{
		url: { type: String, required: true },
		publicId: { type: String, required: true },
	},
	{ _id: false },
);

// One sellable combination, e.g. Shade "Ruby" + Size "50ml". values follow product.options order.
const variantSchema = new mongoose.Schema({
	values: { type: [String], default: [] },
	sku: { type: String, trim: true, uppercase: true, default: null },
	price: {
		type: Number,
		required: true,
		min: 0,
		validate: { validator: Number.isInteger, message: "Variant price must be whole paisa" },
	},
	comparePrice: { type: Number, default: null },
	stock: {
		type: Number,
		required: true,
		min: 0,
		validate: { validator: Number.isInteger, message: "Variant stock must be a whole number" },
	},
	isActive: { type: Boolean, default: true },
	// Search tags for filters, e.g. ["shade:nude", "size:full"] (filled automatically).
	keys: { type: [String], default: [] },
});

// "Skin Type" + "Oily" -> "skin-type:oily". Used by the storefront filters.
export function optionSlug(name) {
	return (
		String(name)
			.toLowerCase()
			.normalize("NFKD")
			.replace(/[\u0300-\u036f]/g, "")
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, "") || "option"
	);
}

export const variantKey = (optionName, value) =>
	`${optionSlug(optionName)}:${String(value).trim().toLowerCase()}`;

const productSchema = new mongoose.Schema(
	{
		storeId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "SaasStore",
			required: true,
			index: true,
		},
		categoryId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "SaasCategory",
			required: true,
		},
		name: {
			type: String,
			required: true,
			trim: true,
			minlength: 2,
			maxlength: 120,
		},
		slug: { type: String, required: true, trim: true, lowercase: true },
		// Sanitized HTML (Tiptap editor se aata hai).
		description: { type: String, default: "", maxlength: 5000 },
		// Paisa mein integer: Rs 1500 = 150000
		price: {
			type: Number,
			required: true,
			min: 0,
			validate: {
				validator: Number.isInteger,
				message: "Price must be a whole number of paisa",
			},
		},
		// Sale se pehle ki price (paisa). Null ho to discount nahi.
		comparePrice: {
			type: Number,
			default: null,
			validate: {
				validator: (v) => v === null || Number.isInteger(v),
				message: "Compare price must be a whole number of paisa",
			},
		},
		sku: { type: String, trim: true, uppercase: true, default: null },
		stock: {
			type: Number,
			required: true,
			min: 0,
			default: 0,
			validate: {
				validator: Number.isInteger,
				message: "Stock must be a whole number",
			},
		},
		images: {
			type: [imageSchema],
			default: [],
			validate: {
				validator: (arr) => arr.length <= 3,
				message: "A product can have at most 3 images",
			},
		},
		isActive: { type: Boolean, default: true },

		// Options like Shade or Size (max 3). When variants exist, price/stock above
		// are filled from them: lowest price and total stock, so lists keep working.
		options: {
			type: [{ _id: false, name: String, values: [String] }],
			default: [],
			validate: { validator: (a) => a.length <= 3, message: "At most 3 options" },
		},
		variants: {
			type: [variantSchema],
			default: [],
			validate: { validator: (a) => a.length <= 100, message: "At most 100 variants" },
		},
	},
	{ timestamps: true },
);

// Keep the summary price and stock in step with the variants.
productSchema.pre("validate", function () {
	if (!this.variants?.length) return;
	// Filter tags for each variant, in the product's own option order.
	for (const v of this.variants) {
		v.keys = v.values.map((value, i) => variantKey(this.options[i]?.name ?? `option-${i}`, value));
	}
	const sellable = this.variants.filter((v) => v.isActive);
	const pool = sellable.length ? sellable : this.variants;
	const cheapest = pool.reduce((a, b) => (b.price < a.price ? b : a));
	this.price = cheapest.price;
	this.comparePrice = cheapest.comparePrice ?? null;
	this.stock = sellable.reduce((n, v) => n + v.stock, 0);
});

export function variantTitle(variant) {
	return variant.values.join(" / ");
}

// Ek store ke andar slug unique rahega.
productSchema.index({ storeId: 1, slug: 1 }, { unique: true });
// Storefront browsing and filters.
productSchema.index({ storeId: 1, isActive: 1, createdAt: -1 });
productSchema.index({ storeId: 1, isActive: 1, price: 1 });
productSchema.index({ storeId: 1, "variants.keys": 1 });

// SKU unique per store, lekin khali (null) SKU bahut saare ho sakte hain.
productSchema.index(
	{ storeId: 1, sku: 1 },
	{ unique: true, partialFilterExpression: { sku: { $type: "string" } } },
);

export const Product = mongoose.model("SaasProduct", productSchema);
