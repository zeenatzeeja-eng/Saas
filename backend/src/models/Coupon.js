import mongoose from "mongoose";

export const COUPON_TYPES = ["percent", "fixed", "free_delivery"];

// Discount code for one store. value: percent (1-100) or paisa for "fixed".
const couponSchema = new mongoose.Schema(
	{
		storeId: { type: mongoose.Schema.Types.ObjectId, ref: "SaasStore", required: true },
		code: { type: String, required: true, trim: true, uppercase: true, maxlength: 30 },
		type: { type: String, enum: COUPON_TYPES, required: true },
		value: { type: Number, min: 0, default: 0 },
		// Order subtotal needed to use the code (paisa).
		minSubtotal: { type: Number, min: 0, default: 0 },
		// null = unlimited
		maxUses: { type: Number, min: 1, default: null },
		usedCount: { type: Number, min: 0, default: 0 },
		startsAt: { type: Date, default: null },
		endsAt: { type: Date, default: null },
		isActive: { type: Boolean, default: true },
	},
	{ timestamps: true },
);

couponSchema.index({ storeId: 1, code: 1 }, { unique: true });

export const Coupon = mongoose.model("SaasCoupon", couponSchema);
