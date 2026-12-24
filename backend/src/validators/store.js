import { z } from "zod";
export const nameIdeasSchema = z.object({
	idea: z
		.string()
		.trim()
		.min(10, "Tell us a little more about what you will sell (at least 10 characters)")
		.max(500, "Keep the description under 500 characters"),
	avoid: z.array(z.string().trim().max(40)).max(12).optional().default([]),
});

export const createStoreSchema = z.object({
	name: z.string().trim().min(2).max(80),
});
