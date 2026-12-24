import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
	{
		storeId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "SaasStore",
			required: true,
		},
		name: { type: String, required: true, trim: true, maxlength: 80 },
		slug: { type: String, required: true, lowercase: true, trim: true },
		// null means a top-level category
		parentId: {
			type: mongoose.Schema.Types.ObjectId,
			ref: "SaasCategory",
			default: null,
		},
		image: { type: String, default: null },
		// Needed to remove the old image from Cloudinary.
		imagePublicId: { type: String, default: null },
		isActive: { type: Boolean, default: true },
		sortOrder: { type: Number, default: 0 },
	},
	{ timestamps: true },
);

// A slug is unique inside one store, not across the whole platform.
categorySchema.index({ storeId: 1, slug: 1 }, { unique: true });
categorySchema.index({ storeId: 1, parentId: 1, sortOrder: 1 });

export const Category = mongoose.model("SaasCategory", categorySchema);
