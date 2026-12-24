import { z } from "zod";

const name = z.string().trim().min(2).max(80);
const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
// Empty string or null means "no parent" (top-level category).
const parentId = z
	.union([objectId, z.literal(""), z.null()])
	.transform((value) => value || null);
const sortOrder = z.coerce.number().int().min(0).max(9999);
// Form fields arrive as "true"/"false" strings.
const flag = z.union([
	z.boolean(),
	z.enum(["true", "false"]).transform((value) => value === "true"),
]);

export const createCategorySchema = z.object({
	name,
	parentId: parentId.optional(),
	sortOrder: sortOrder.optional(),
	isActive: flag.optional(),
});

export const updateCategorySchema = z.object({
	name: name.optional(),
	parentId: parentId.optional(),
	sortOrder: sortOrder.optional(),
	isActive: flag.optional(),
	removeImage: flag.optional(),
});
