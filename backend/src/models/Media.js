import mongoose from "mongoose";

// One image in a store's media library.
const mediaSchema = new mongoose.Schema(
	{
		storeId: { type: mongoose.Schema.Types.ObjectId, ref: "SaasStore", required: true },
		url: { type: String, required: true },
		publicId: { type: String, required: true, select: false },
		name: { type: String, trim: true, maxlength: 120, default: "" },
		bytes: { type: Number, default: 0 },
	},
	{ timestamps: true },
);

mediaSchema.index({ storeId: 1, createdAt: -1 });

export const Media = mongoose.model("SaasMedia", mediaSchema);
