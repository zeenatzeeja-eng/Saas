import mongoose from "mongoose";

export const ROLES = ["super_admin", "store_admin", "customer"];

const userSchema = new mongoose.Schema(
	{
		name: { type: String, required: true, trim: true, maxlength: 80 },
		email: {
			type: String,
			required: true,
			lowercase: true,
			trim: true,
			maxlength: 254,
		},
		passwordHash: { type: String, required: true, select: false },
		role: { type: String, enum: ROLES, required: true },
		storeId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "SaasStore",
			default: null,
			required: function () {
				return this.role === "customer";
			},
		},
		status: { type: String, enum: ["active", "blocked"], default: "active" },
		// Password reset: only a SHA-256 hash of the emailed token is stored.
		resetTokenHash: { type: String, default: null, select: false },
		resetTokenExpires: { type: Date, default: null, select: false },
		// Sessions (JWTs) issued before this moment are refused.
		passwordChangedAt: { type: Date, default: null },
		// Internal. Sellers/admins share one email space; customers are unique per store.
		emailScope: { type: String, required: true },
	},
	{ timestamps: true },
);

userSchema.pre("validate", function () {
	this.emailScope =
		this.role === "customer" ? `store:${this.storeId}` : "platform";
});

userSchema.index({ emailScope: 1, email: 1 }, { unique: true });

export const User = mongoose.model("SaasUser", userSchema);
