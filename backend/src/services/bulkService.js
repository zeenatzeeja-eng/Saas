import { Category } from "../models/Category.js";
import { validateProductInput } from "../validators/product.js";
import { createProduct } from "./productService.js";
import { slugify } from "../utils/slug.js";

export const MAX_BULK_ROWS = 200;

// Rs text from a spreadsheet -> paisa ("1,500.50" -> 150050). "" stays "".
function rupeesToPaisa(value) {
	const text = String(value ?? "").replace(/,/g, "").trim();
	if (text === "") return "";
	const n = Number(text);
	return Number.isFinite(n) ? Math.round(n * 100) : "x";
}

// Imports products from parsed CSV rows. Each row is checked on its own: good rows
// are created, bad rows come back with a message. Categories are matched by name
// and created when missing.
export async function importProducts(storeId, rows) {
	const created = [];
	const errors = [];
	const categories = await Category.find({ storeId }).select("name slug");
	const byName = new Map(categories.map((c) => [c.name.toLowerCase(), c]));

	for (const [index, row] of rows.entries()) {
		const line = index + 2; // row 1 is the header in the spreadsheet
		try {
			const catName = String(row.category ?? "").trim();
			if (!catName) throw new Error("Category is required");
			let category = byName.get(catName.toLowerCase());
			if (!category) {
				category = await Category.create({
					storeId,
					name: catName.slice(0, 80),
					slug: `${slugify(catName) || "category"}-${Date.now().toString(36)}`,
				});
				byName.set(catName.toLowerCase(), category);
			}
			const price = rupeesToPaisa(row.price);
			const comparePrice = rupeesToPaisa(row.comparePrice);
			if (price === "" || price === "x" || price < 0) throw new Error("Price must be a number in Rupees, like 1499");
			if (comparePrice === "x") throw new Error("comparePrice must be a number in Rupees, or empty");
			const v = validateProductInput({
				name: row.name,
				categoryId: String(category._id),
				price,
				comparePrice,
				sku: row.sku ?? "",
				stock: row.stock === undefined || row.stock === "" ? 0 : Number(row.stock),
				description: row.description ? `<p>${String(row.description)}</p>` : undefined,
				isActive: String(row.active ?? "true").trim().toLowerCase() !== "false",
			});
			if (!v.ok) throw new Error(Object.values(v.errors)[0]);
			const product = await createProduct({ storeId, data: v.data, files: [] });
			created.push({ line, id: String(product._id), name: product.name });
		} catch (err) {
			errors.push({ line, name: String(row.name ?? "").slice(0, 120), message: err.message });
			// Plan limit reached: no point trying the remaining rows.
			if (err.status === 403) {
				for (let i = index + 1; i < rows.length; i++) {
					errors.push({ line: i + 2, name: String(rows[i].name ?? "").slice(0, 120), message: err.message });
				}
				break;
			}
		}
	}
	return { created, errors };
}
