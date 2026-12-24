import mongoose from "mongoose";

const planSchema = new mongoose.Schema(
	{
		key: { type: String, required: true, unique: true, enum: ["free", "pro"] },
		name: { type: String, required: true, trim: true },
		limits: {
			maxProducts: { type: Number, required: true, min: 0 },
		},
	},
	{ timestamps: true },
);

export const Plan = mongoose.model("SaasPlan", planSchema);
