import mongoose from "mongoose";

// awaiting_payment: card order waiting for Stripe; becomes "pending" once paid,
// or "cancelled" if the customer never pays (stock is returned).
export const ORDER_STATUSES = [
	"awaiting_payment",
	"pending",
	"accepted",
	"shipped",
	"delivered",
	"cancelled",
];
export const PAYMENT_METHODS = ["cod", "card", "manual"];
export const RETURN_STATUSES = ["requested", "approved", "rejected", "received", "refunded"];

// Product details are copied into the order, so later price or name changes
// never change what the customer bought.
const itemSchema = new mongoose.Schema(
	{
		productId: { type: mongoose.Schema.Types.ObjectId, ref: "SaasProduct", required: true },
		variantId: { type: mongoose.Schema.Types.ObjectId, default: null },
		variantTitle: { type: String, default: null },
		name: { type: String, required: true },
		sku: { type: String, default: null },
		image: { type: String, default: null },
		price: { type: Number, required: true, min: 0 }, // paisa
		quantity: { type: Number, required: true, min: 1 },
		lineTotal: { type: Number, required: true, min: 0 }, // paisa
	},
	{ _id: false },
);

const orderSchema = new mongoose.Schema(
	{
		storeId: { type: mongoose.Schema.Types.ObjectId, ref: "SaasStore", required: true },
		// Logged-in shopper who placed it (null for guest checkout and manual orders).
		customerId: { type: mongoose.Schema.Types.ObjectId, ref: "SaasUser", default: null },
		// "online" = storefront checkout, "manual" = created by the seller in the dashboard.
		source: { type: String, enum: ["online", "manual"], default: "online" },
		// Per store: 1001, 1002, ... (from Store.orderSeq)
		orderNumber: { type: Number, required: true },
		customer: {
			name: { type: String, required: true, trim: true, maxlength: 80 },
			phone: { type: String, required: true, trim: true, maxlength: 20 },
			email: { type: String, trim: true, lowercase: true, maxlength: 254, default: null },
			address: { type: String, required: true, trim: true, maxlength: 200 },
			city: { type: String, required: true, trim: true, maxlength: 60 },
			notes: { type: String, trim: true, maxlength: 300, default: "" },
		},
		items: {
			type: [itemSchema],
			validate: { validator: (a) => a.length > 0, message: "An order needs at least one item" },
		},
		subtotal: { type: Number, required: true, min: 0 },
		// Coupon discount in paisa (total = subtotal - discount + deliveryFee).
		discount: { type: Number, min: 0, default: 0 },
		coupon: {
			type: { _id: false, code: String, couponId: mongoose.Schema.Types.ObjectId },
			default: null,
		},
		deliveryFee: { type: Number, required: true, min: 0, default: 0 },
		total: { type: Number, required: true, min: 0 },
		paymentMethod: { type: String, enum: PAYMENT_METHODS, default: "cod" },
		paymentStatus: { type: String, enum: ["unpaid", "paid", "refunded"], default: "unpaid" },
		stripeSessionId: { type: String, default: null },
		stripePaymentIntentId: { type: String, default: null },
		// Whole-order return requested by the customer (or opened by the seller).
		return: {
			type: {
				_id: false,
				status: { type: String, enum: RETURN_STATUSES, required: true },
				reason: { type: String, trim: true, maxlength: 500, default: "" },
				sellerNote: { type: String, trim: true, maxlength: 300, default: "" },
				refundAmount: { type: Number, min: 0, default: 0 }, // paisa
				requestedAt: { type: Date, default: Date.now },
				updatedAt: { type: Date, default: Date.now },
			},
			default: null,
		},
		status: { type: String, enum: ORDER_STATUSES, default: "pending" },
		statusHistory: {
			type: [
				{
					_id: false,
					status: { type: String, enum: ORDER_STATUSES, required: true },
					at: { type: Date, default: Date.now },
					note: { type: String, trim: true, maxlength: 200, default: "" },
				},
			],
			default: [],
		},
		// Random secret for the customer's confirmation page (no customer login yet).
		accessToken: { type: String, required: true, select: false },
	},
	{ timestamps: true },
);

orderSchema.index({ storeId: 1, orderNumber: 1 }, { unique: true });
orderSchema.index({ storeId: 1, status: 1, createdAt: -1 });
orderSchema.index({ storeId: 1, createdAt: -1 });
orderSchema.index({ storeId: 1, customerId: 1, createdAt: -1 });
orderSchema.index({ storeId: 1, "return.status": 1 });
orderSchema.index({ stripeSessionId: 1 }, { sparse: true });

export const Order = mongoose.model("SaasOrder", orderSchema);
