import { z } from "zod";

// "Write with AI" on the product form. The text goes to the AI as data, never as instructions.
export const productDescriptionSchema = z.object({
	name: z.string().trim().min(2, "Enter the product name first").max(120),
	category: z.string().trim().max(80).optional().default(""),
	notes: z.string().trim().max(500).optional().default(""),
});
