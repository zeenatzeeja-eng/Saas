import cloudinary from "../config/cloudinary.js";
import { Category } from "../models/Category.js";
import { Plan } from "../models/Plan.js";
import { Product } from "../models/Product.js";
import { Store } from "../models/Store.js";
import { AppError } from "../utils/AppError.js";

const MAX_IMAGES = 3;
const DEFAULT_FREE_LIMIT = 20;
const MAX_SLUG_ATTEMPTS = 5;
const DUPLICATE_SKU_MESSAGE =
	"This SKU is already used by another product in your store";

function slugify(text) {
	return (
		text
			.toLowerCase()
			.trim()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/^-+|-+$/g, "") || "product"
	);
}

async function uniqueSlug(storeId, base) {
	let slug = base;
	let n = 2;
	while (await Product.exists({ storeId, slug })) {
		slug = `${base}-${n}`;
		n += 1;
	}
	return slug;
}

async function assertCategoryInStore(categoryId, storeId) {
	const found = await Category.exists({ _id: categoryId, storeId });
	if (!found) throw new AppError(400, "Category not found in your store");
}

async function assertPlanLimit(storeId) {
	// Limit store ke apne plan se aati hai (DB se, taake admin badle to foran lage).
	// Plan na mile to Free plan, phir default.
	const store = await Store.findById(storeId).select("planId").populate("planId");
	const plan = store?.planId ?? (await Plan.findOne({ key: "free" }));
	const max = plan?.limits?.maxProducts ?? DEFAULT_FREE_LIMIT;
	const count = await Product.countDocuments({ storeId });
	if (count >= max) {
		throw new AppError(
			403,
			`Your plan allows up to ${max} products. Upgrade to add more.`,
		);
	}
}

// Compare price, price se zyada honi chahiye (warna discount ka matlab nahi).
function assertComparePrice(price, comparePrice) {
	if (
		comparePrice !== null &&
		comparePrice !== undefined &&
		comparePrice <= price
	) {
		throw new AppError(400, "Compare price must be higher than the price");
	}
}

// Duplicate SKU ka database error ko 409 mein badal do.
function mapDuplicateSku(err) {
	if (err?.code === 11000 && err.keyPattern?.sku) {
		return new AppError(409, DUPLICATE_SKU_MESSAGE);
	}
	return err;
}

function uploadBuffer(buffer, folder) {
	return new Promise((resolve, reject) => {
		const stream = cloudinary.uploader.upload_stream(
			{ folder },
			(err, result) => (err ? reject(err) : resolve(result)),
		);
		stream.end(buffer);
	});
}

async function destroyImages(images) {
	await Promise.all(
		images.map((img) =>
			cloudinary.uploader.destroy(img.publicId).catch(() => {}),
		),
	);
}

// Sab images upload karta hai. Agar koi ek fail ho to jo upload ho chuke unhe hata deta hai.
async function uploadImages(files, storeId) {
	const uploaded = [];
	try {
		for (const file of files) {
			const result = await uploadBuffer(
				file.buffer,
				`saas/${storeId}/products`,
			);
			uploaded.push({ url: result.secure_url, publicId: result.public_id });
		}
		return uploaded;
	} catch (err) {
		console.error("Cloudinary upload failed:", err);
		await destroyImages(uploaded);
		throw new AppError(502, "Image upload failed. Please try again.");
	}
}

export async function createProduct({ storeId, data, files }) {
	await assertCategoryInStore(data.categoryId, storeId);
	await assertPlanLimit(storeId);
	// With variants, price and compare price come from the variants (checked per variant).
	if (data.variants?.length) delete data.comparePrice;
	else assertComparePrice(data.price, data.comparePrice);

	const images = await uploadImages(files, storeId);
	try {
		// Do requests ek hi slug chun sakti hain: slug ke duplicate par dobara try karo.
		for (let attempt = 1; ; attempt++) {
			const slug = await uniqueSlug(storeId, slugify(data.name));
			try {
				return await Product.create({ ...data, storeId, slug, images });
			} catch (err) {
				const slugClash = err?.code === 11000 && err.keyPattern?.slug;
				if (!slugClash || attempt >= MAX_SLUG_ATTEMPTS) throw err;
			}
		}
	} catch (err) {
		await destroyImages(images);
		throw mapDuplicateSku(err);
	}
}

// Name search ke liye user ka text regex mein safe banao.
function escapeRegex(text) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const LOW_STOCK = 5;

export async function listProducts({
	storeId,
	categoryId,
	q,
	stock,
	status,
	sale,
	page,
	limit,
}) {
	const filter = { storeId };
	if (categoryId) filter.categoryId = categoryId;
	if (q) filter.name = { $regex: escapeRegex(q), $options: "i" };
	if (stock === "in") filter.stock = { $gt: 0 };
	if (stock === "out") filter.stock = 0;
	// Low stock: 1 se LOW_STOCK tak (dashboard wali ginti jaisa).
	if (stock === "low") filter.stock = { $gt: 0, $lte: LOW_STOCK };
	if (status === "active") filter.isActive = true;
	if (status === "hidden") filter.isActive = false;
	if (sale) filter.$expr = { $and: [{ $ne: ["$comparePrice", null] }, { $gt: ["$comparePrice", "$price"] }] };

	const [items, total] = await Promise.all([
		Product.find(filter)
			.sort({ createdAt: -1 })
			.skip((page - 1) * limit)
			.limit(limit),
		Product.countDocuments(filter),
	]);
	return { items, total };
}

export async function getProduct({ storeId, id }) {
	const product = await Product.findOne({ _id: id, storeId });
	if (!product) throw new AppError(404, "Product not found");
	return product;
}

export async function updateProduct({
	storeId,
	id,
	data,
	files,
	removeImages,
}) {
	const product = await getProduct({ storeId, id });

	if (data.categoryId) {
		await assertCategoryInStore(data.categoryId, storeId);
	}

	const willHaveVariants = data.variants ? data.variants.length > 0 : product.variants.length > 0;
	if (willHaveVariants) {
		delete data.comparePrice;
		delete data.price;
		delete data.stock;
	} else {
		const nextPrice = data.price ?? product.price;
		const nextComparePrice =
			data.comparePrice !== undefined ? data.comparePrice : product.comparePrice;
		assertComparePrice(nextPrice, nextComparePrice);
	}

	const toRemove = product.images.filter((img) =>
		removeImages.includes(img.url),
	);
	const kept = product.images.filter((img) => !removeImages.includes(img.url));

	if (kept.length + files.length > MAX_IMAGES) {
		throw new AppError(400, "A product can have at most 3 images");
	}

	const uploaded = await uploadImages(files, storeId);
	try {
		Object.assign(product, data);
		product.images = [...kept, ...uploaded];
		await product.save();
	} catch (err) {
		await destroyImages(uploaded);
		throw mapDuplicateSku(err);
	}

	// Save ho jane ke baad hi purani images Cloudinary se hatao.
	await destroyImages(toRemove);
	return product;
}

export async function deleteProduct({ storeId, id }) {
	const product = await getProduct({ storeId, id });
	await destroyImages(product.images);
	await product.deleteOne();
}
