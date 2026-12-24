import { cleanDescription } from "../utils/sanitizeDescription.js";

const OBJECT_ID = /^[a-f\d]{24}$/i;
const SKU_PATTERN = /^[A-Za-z0-9-]{3,40}$/;
const MAX_STOCK = 99999;
// Rs 1 crore, paisa mein. Is se bari price galti hi hogi.
const MAX_PRICE = 1_000_000_000;
const MAX_DESCRIPTION = 5000;

// Multipart forms send arrays as JSON strings.
function parseList(raw) {
	if (raw === undefined) return undefined;
	if (typeof raw === "string") {
		try {
			raw = JSON.parse(raw);
		} catch {
			return null;
		}
	}
	return Array.isArray(raw) ? raw : null;
}

const clean = (v, max) => String(v ?? "").trim().slice(0, max);

// Options (max 3, each with up to 20 values) and their variants.
// Returns { options, variants } or { error }.
export function validateVariants(rawOptions, rawVariants) {
	const options = parseList(rawOptions) ?? (rawOptions === undefined ? [] : null);
	const variants = parseList(rawVariants) ?? (rawVariants === undefined ? [] : null);
	if (options === null || variants === null) return { error: "Options and variants must be lists" };
	if (options.length > 3) return { error: "A product can have at most 3 options" };

	const cleanOptions = [];
	for (const o of options) {
		const name = clean(o?.name, 30);
		if (!name) return { error: "Every option needs a name, like Shade or Size" };
		if (cleanOptions.some((x) => x.name.toLowerCase() === name.toLowerCase())) {
			return { error: `Option "${name}" is listed twice` };
		}
		const values = [...new Set((Array.isArray(o.values) ? o.values : []).map((v) => clean(v, 30)).filter(Boolean))];
		if (values.length === 0) return { error: `Add at least one value for ${name}` };
		if (values.length > 20) return { error: `${name} can have at most 20 values` };
		cleanOptions.push({ name, values });
	}
	if (cleanOptions.length === 0) {
		return variants.length ? { error: "Add options before adding variants" } : { options: [], variants: [] };
	}
	if (variants.length === 0) return { error: "Add at least one variant" };
	if (variants.length > 100) return { error: "A product can have at most 100 variants" };

	const seen = new Set();
	const skus = new Set();
	const cleanVariants = [];
	for (const v of variants) {
		const values = Array.isArray(v?.values) ? v.values.map((x) => clean(x, 30)) : [];
		const title = values.join(" / ");
		if (values.length !== cleanOptions.length || values.some((x, i) => !cleanOptions[i].values.includes(x))) {
			return { error: `Variant "${title || "?"}" does not match the options` };
		}
		if (seen.has(title)) return { error: `Variant ${title} is listed twice` };
		seen.add(title);

		const price = Number(v.price);
		if (!Number.isInteger(price) || price < 0 || price > MAX_PRICE) return { error: `${title}: enter a valid price` };
		let comparePrice = null;
		if (v.comparePrice !== undefined && v.comparePrice !== null && v.comparePrice !== "") {
			comparePrice = Number(v.comparePrice);
			if (!Number.isInteger(comparePrice) || comparePrice <= price || comparePrice > MAX_PRICE) {
				return { error: `${title}: compare price must be higher than the price` };
			}
		}
		const stock = Number(v.stock ?? 0);
		if (!Number.isInteger(stock) || stock < 0 || stock > MAX_STOCK) return { error: `${title}: stock must be 0 to ${MAX_STOCK}` };
		const sku = clean(v.sku, 40);
		if (sku && !SKU_PATTERN.test(sku)) return { error: `${title}: SKU must be 3 to 40 letters, digits or dashes` };
		if (sku && skus.has(sku.toUpperCase())) return { error: `SKU ${sku} is used twice` };
		if (sku) skus.add(sku.toUpperCase());

		cleanVariants.push({
			...(OBJECT_ID.test(String(v._id ?? v.id ?? "")) ? { _id: String(v._id ?? v.id) } : {}),
			values,
			price,
			comparePrice,
			stock,
			sku: sku ? sku.toUpperCase() : null,
			isActive: v.isActive !== false && v.isActive !== "false",
		});
	}
	return { options: cleanOptions, variants: cleanVariants };
}

// partial = true ho to sirf wo fields check hon jo body mein hain (PATCH ke liye).
export function validateProductInput(body, { partial = false } = {}) {
	const errors = {};
	const data = {};

	// Variants first: with variants, price and stock come from them.
	let hasVariants = false;
	if (body.options !== undefined || body.variants !== undefined) {
		const v = validateVariants(body.options, body.variants);
		if (v.error) errors.variants = v.error;
		else {
			data.options = v.options;
			data.variants = v.variants;
			hasVariants = v.variants.length > 0;
		}
	}

	if (!partial || body.name !== undefined) {
		const name = String(body.name ?? "").trim();
		if (name.length < 2 || name.length > 120) {
			errors.name = "Name must be 2 to 120 characters";
		} else {
			data.name = name;
		}
	}

	if (body.description !== undefined) {
		const description = cleanDescription(String(body.description ?? ""));
		if (description.length > MAX_DESCRIPTION) {
			errors.description = `Description must be ${MAX_DESCRIPTION} characters or less`;
		} else {
			data.description = description;
		}
	}

	if (!partial || body.categoryId !== undefined) {
		const categoryId = String(body.categoryId ?? "");
		if (!OBJECT_ID.test(categoryId)) {
			errors.categoryId = "Category is required";
		} else {
			data.categoryId = categoryId;
		}
	}

	if ((!partial && !hasVariants) || (body.price !== undefined && !hasVariants)) {
		const price = Number(body.price);
		if (
			body.price === "" ||
			body.price === undefined ||
			!Number.isInteger(price) ||
			price < 0 ||
			price > MAX_PRICE
		) {
			errors.price = `Price must be a whole number from 0 to ${MAX_PRICE} (in paisa)`;
		} else {
			data.price = price;
		}
	}

	// Compare price (sale se pehle wali price). Khali ya null = clear.
	if (body.comparePrice !== undefined) {
		if (body.comparePrice === "" || body.comparePrice === null) {
			data.comparePrice = null;
		} else {
			const comparePrice = Number(body.comparePrice);
			if (
				!Number.isInteger(comparePrice) ||
				comparePrice < 0 ||
				comparePrice > MAX_PRICE
			) {
				errors.comparePrice = `Compare price must be a whole number from 0 to ${MAX_PRICE}`;
			} else {
				data.comparePrice = comparePrice;
			}
		}
	}

	// SKU: khali ho to null. Store ke andar unique hoga. Uppercase mein save hota hai,
	// taake "edu-101" aur "EDU-101" ek hi samjhe jaayein.
	if (body.sku !== undefined) {
		const sku = String(body.sku ?? "").trim();
		if (sku === "") {
			data.sku = null;
		} else if (!SKU_PATTERN.test(sku)) {
			errors.sku = "SKU must be 3 to 40 letters, digits or dashes";
		} else {
			data.sku = sku.toUpperCase();
		}
	}

	if ((!partial && !hasVariants) || (body.stock !== undefined && !hasVariants)) {
		const stock =
			body.stock === undefined || body.stock === "" ? 0 : Number(body.stock);
		if (!Number.isInteger(stock) || stock < 0 || stock > MAX_STOCK) {
			errors.stock = `Stock must be a whole number from 0 to ${MAX_STOCK}`;
		} else {
			data.stock = stock;
		}
	}

	if (body.isActive !== undefined) {
		if (body.isActive === true || body.isActive === "true")
			data.isActive = true;
		else if (body.isActive === false || body.isActive === "false")
			data.isActive = false;
		else errors.isActive = "isActive must be true or false";
	}

	return { ok: Object.keys(errors).length === 0, errors, data };
}
