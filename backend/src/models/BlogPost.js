import mongoose from "mongoose";

const postSchema = new mongoose.Schema(
	{
		storeId: { type: mongoose.Schema.Types.ObjectId, ref: "SaasStore", required: true },
		title: { type: String, required: true, trim: true, maxlength: 120 },
		slug: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
		excerpt: { type: String, trim: true, maxlength: 300, default: "" },
		// Sanitized HTML from the editor (images allowed, https only).
		content: { type: String, default: "", maxlength: 50000 },
		coverImage: { type: String, default: null },
		published: { type: Boolean, default: false },
		publishedAt: { type: Date, default: null },
	},
	{ timestamps: true },
);

postSchema.index({ storeId: 1, slug: 1 }, { unique: true });
postSchema.index({ storeId: 1, published: 1, publishedAt: -1 });

export const BlogPost = mongoose.model("SaasBlogPost", postSchema);
