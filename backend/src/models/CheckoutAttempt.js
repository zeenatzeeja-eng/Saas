import mongoose from "mongoose";

// A shopper who reached checkout and left contact details. If no order follows,
// it shows up as an abandoned cart for the seller to follow up.
const attemptSchema = new mongoose.Schema(
	{
		storeId: { type: mongoose.Schema.Types.ObjectId, ref: "SaasStore", required: true },
		// Random id kept in the shopper's browser, one per cart.
		token: { type: String, required: true, maxlength: 64 },
		customer: {
			name: { type: String, trim: true, maxlength: 80, default: "" },
			phone: { type: String, trim: true, maxlength: 20, default: "" },
			email: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
		},
		items: {
			type: [
				{
					_id: false,
					productId: { type: mongoose.Schema.Types.ObjectId, ref: "SaasProduct" },
					variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
					variantTitle: { type: String, default: null },
					name: String,
					image: { type: String, default: null },
					price: Number,
					quantity: Number,
				},
			],
			default: [],
		},
		subtotal: { type: Number, default: 0 },
		converted: { type: Boolean, default: false },
		orderId: { type: mongoose.Schema.Types.ObjectId, ref: "SaasOrder", default: null },
		remindedAt: { type: Date, default: null },
		dismissed: { type: Boolean, default: false },
	},
	{ timestamps: true },
);

attemptSchema.index({ storeId: 1, token: 1 }, { unique: true });
attemptSchema.index({ storeId: 1, converted: 1, dismissed: 1, updatedAt: -1 });
// Old carts are deleted automatically after 60 days.
attemptSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 24 * 60 * 60 });

export const CheckoutAttempt = mongoose.model("SaasCheckoutAttempt", attemptSchema);
