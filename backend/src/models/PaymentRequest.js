import mongoose from "mongoose";
import { PLAN_KEYS } from "../config/plans.js";

export const MANUAL_METHODS = ["bank_transfer", "jazzcash", "easypaisa"];
export const PAYMENT_REQUEST_STATUSES = ["pending", "approved", "rejected"];

// A seller's "I paid by bank transfer / JazzCash" with a receipt, waiting for the
// super admin. Only an approval changes the store's plan.
const paymentRequestSchema = new mongoose.Schema(
	{
		storeId: { type: mongoose.Schema.Types.ObjectId, ref: "SaasStore", required: true },
		planKey: { type: String, enum: PLAN_KEYS, required: true },
		// Plan price when sent, in paisa (the admin compares it with the receipt).
		amount: { type: Number, required: true, min: 0 },
		method: { type: String, enum: MANUAL_METHODS, required: true },
		// Transaction ID / reference number from the bank or JazzCash message.
		reference: { type: String, required: true, trim: true, maxlength: 80 },
		receipt: {
			url: { type: String, required: true },
			publicId: { type: String, required: true },
		},
		status: { type: String, enum: PAYMENT_REQUEST_STATUSES, default: "pending" },
		rejectReason: { type: String, trim: true, maxlength: 300, default: "" },
		reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "SaasUser", default: null },
		reviewedAt: { type: Date, default: null },
		// The paid-until date this approval gave the store.
		periodEnd: { type: Date, default: null },
	},
	{ timestamps: true },
);

paymentRequestSchema.index({ storeId: 1, createdAt: -1 });
paymentRequestSchema.index({ status: 1, createdAt: -1 });
// One receipt waiting at a time per store (the database enforces it).
paymentRequestSchema.index({ storeId: 1 }, { unique: true, partialFilterExpression: { status: "pending" } });

export const PaymentRequest = mongoose.model("SaasPaymentRequest", paymentRequestSchema);
