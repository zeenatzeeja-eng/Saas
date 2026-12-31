import mongoose from "mongoose";

// Platform-wide settings the super admin edits (one document, key "main").
const platformSettingSchema = new mongoose.Schema(
	{
		key: { type: String, required: true, unique: true, default: "main" },
		// Bank transfer / JazzCash / Easypaisa for plan payments (docs/premium-plans.md, step 4b).
		manualPayment: {
			enabled: { type: Boolean, default: false },
			// Account names and numbers sellers send money to. Plain text, shown as written.
			instructions: { type: String, trim: true, maxlength: 2000, default: "" },
		},
	},
	{ timestamps: true },
);

export const PlatformSetting = mongoose.model("SaasPlatformSetting", platformSettingSchema);
