import mongoose from "mongoose";
import { validateProductInput } from "../validators/product.js";
import { AppError } from "../utils/AppError.js";
import {
	createProduct,
	deleteProduct,
	getProduct,
	listProducts,
	updateProduct,
} from "../services/productService.js";

function isValidId(id) {
	return (
		mongoose.Types.ObjectId.isValid(id) &&
		String(new mongoose.Types.ObjectId(id)) === id
	);
}

// Response mein sirf wo fields jo storefront aur dashboard ko chahiye. publicId nahi jata.
function toPublicProduct(p) {
	return {
		id: String(p._id),
		categoryId: String(p.categoryId),
		name: p.name,
		slug: p.slug,
		description: p.description,
		price: p.price,
		comparePrice: p.comparePrice ?? null,
		sku: p.sku ?? null,
		stock: p.stock,
		isActive: p.isActive,
		images: p.images.map((img) => ({ url: img.url })),
		options: p.options ?? [],
		variants: (p.variants ?? []).map((v) => ({
			id: String(v._id),
			values: v.values,
			title: v.values.join(" / "),
			sku: v.sku ?? null,
			price: v.price,
			comparePrice: v.comparePrice ?? null,
			stock: v.stock,
			isActive: v.isActive,
		})),
		createdAt: p.createdAt,
		updatedAt: p.updatedAt,
	};
}
// removeImages multipart mein JSON string ho sakta hai, ya JSON body mein array.
function parseRemoveImages(raw) {
	if (raw === undefined || raw === null || raw === "") return [];
	let list = raw;
	if (typeof raw === "string") {
		try {
			list = JSON.parse(raw);
		} catch {
			throw new AppError(400, "removeImages must be a list of image URLs");
		}
	}
	if (!Array.isArray(list) || !list.every((s) => typeof s === "string")) {
		throw new AppError(400, "removeImages must be a list of image URLs");
	}
	return list;
}

export async function create(req, res) {
	const v = validateProductInput(req.body ?? {});
	if (!v.ok) {
		return res.status(400).json({
			error: { message: Object.values(v.errors)[0], fields: v.errors },
		});
	}
	const product = await createProduct({
		storeId: req.user.storeId,
		data: v.data,
		files: req.files ?? [],
	});
	res.status(201).json({ product: toPublicProduct(product) });
}

export async function list(req, res) {
	const { categoryId } = req.query;
	if (categoryId !== undefined && !isValidId(categoryId)) {
		return res.status(400).json({ error: { message: "Invalid categoryId" } });
	}
	const page = Math.max(1, Number(req.query.page) || 1);
	const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
	const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 100) : "";
	const stock = ["in", "out", "low"].includes(req.query.stock) ? req.query.stock : "";
	const status = ["active", "hidden"].includes(req.query.status) ? req.query.status : "";
	const sale = req.query.sale === "1";

	const { items, total } = await listProducts({
		storeId: req.user.storeId,
		categoryId,
		q,
		stock,
		status,
		sale,
		page,
		limit,
	});
	res.json({
		products: items.map(toPublicProduct),
		total,
		page,
		limit,
	});
}

export async function getOne(req, res) {
	if (!isValidId(req.params.id)) {
		return res.status(404).json({ error: { message: "Product not found" } });
	}
	const product = await getProduct({
		storeId: req.user.storeId,
		id: req.params.id,
	});
	res.json({ product: toPublicProduct(product) });
}

export async function update(req, res) {
	if (!isValidId(req.params.id)) {
		return res.status(404).json({ error: { message: "Product not found" } });
	}
	const body = req.body ?? {};
	const v = validateProductInput(body, { partial: true });
	if (!v.ok) {
		return res.status(400).json({
			error: { message: Object.values(v.errors)[0], fields: v.errors },
		});
	}

	const removeImages = parseRemoveImages(body.removeImages);
	const files = req.files ?? [];

	if (
		Object.keys(v.data).length === 0 &&
		files.length === 0 &&
		removeImages.length === 0
	) {
		return res.status(400).json({ error: { message: "Nothing to change" } });
	}

	const product = await updateProduct({
		storeId: req.user.storeId,
		id: req.params.id,
		data: v.data,
		files,
		removeImages,
	});
	res.json({ product: toPublicProduct(product) });
}

export async function remove(req, res) {
	if (!isValidId(req.params.id)) {
		return res.status(404).json({ error: { message: "Product not found" } });
	}
	await deleteProduct({ storeId: req.user.storeId, id: req.params.id });
	res.status(204).end();
}
