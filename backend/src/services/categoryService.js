import { randomInt } from "node:crypto";
import mongoose from "mongoose";
import { Category } from "../models/Category.js";
import { AppError } from "../utils/AppError.js";
import { slugify } from "../utils/slug.js";
import { logger } from "../config/logger.js";
import { uploadImage, deleteImage } from "./imageService.js";
import { Product } from "../models/Product.js";

const MAX_SLUG_ATTEMPTS = 20;

const imageFolder = (storeId) => `saas/${storeId}/categories`;

// "face-care", then "face-care-2", "face-care-3"... inside one store.
async function uniqueSlug(storeId, name) {
	const base = slugify(name) || "category";
	for (let n = 1; n <= MAX_SLUG_ATTEMPTS; n++) {
		const slug = n === 1 ? base : `${base}-${n}`;
		if (!(await Category.exists({ storeId, slug }))) return slug;
	}
	return `${base}-${randomInt(1000, 10000)}`;
}

// A parent must be a top-level category of the same store (max 2 levels).
async function assertValidParent(storeId, parentId, selfId = null) {
	if (selfId && String(parentId) === String(selfId)) {
		throw new AppError(400, "A category cannot be its own parent");
	}
	const parent = await Category.findOne({ _id: parentId, storeId });
	if (!parent) throw new AppError(400, "Parent category not found");
	if (parent.parentId) {
		throw new AppError(400, "Categories can only be one level deep");
	}
}

// Two requests can pick the same slug at once, so retry on a duplicate key.
async function saveWithUniqueSlug(storeId, data, image) {
	for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt++) {
		try {
			return await Category.create({
				storeId,
				name: data.name,
				slug: await uniqueSlug(storeId, data.name),
				parentId: data.parentId ?? null,
				sortOrder: data.sortOrder,
				isActive: data.isActive,
				image: image?.url ?? null,
				imagePublicId: image?.publicId ?? null,
			});
		} catch (err) {
			if (err.code !== 11000) throw err;
		}
	}
	throw new AppError(500, "Could not create a unique category link, try again");
}

export async function findCategoryForStore(storeId, id) {
	const category = mongoose.isValidObjectId(id)
		? await Category.findOne({ _id: id, storeId })
		: null;
	if (!category) throw new AppError(404, "Category not found");
	return category;
}

export function listCategoriesForStore(storeId) {
	return Category.find({ storeId }).sort({ sortOrder: 1, name: 1 });
}

// { categoryId: number of products } for one store, in a single query.
export async function countProductsByCategory(storeId) {
	const rows = await Product.aggregate([
		{ $match: { storeId: new mongoose.Types.ObjectId(String(storeId)) } },
		{ $group: { _id: "$categoryId", count: { $sum: 1 } } },
	]);
	return new Map(rows.map((r) => [String(r._id), r.count]));
}

export async function createCategoryForStore(storeId, data, file) {
	if (data.parentId) await assertValidParent(storeId, data.parentId);

	const image = file
		? await uploadImage(file.buffer, imageFolder(storeId))
		: null;
	try {
		const category = await saveWithUniqueSlug(storeId, data, image);
		logger.info({ storeId, categoryId: category._id }, "category created");
		return category;
	} catch (err) {
		await deleteImage(image?.publicId); // do not leave an orphan image
		throw err;
	}
}

export async function updateCategoryForStore(storeId, id, data, file) {
	const category = await findCategoryForStore(storeId, id);
	const { removeImage, ...fields } = data;

	if (Object.keys(fields).length === 0 && removeImage === undefined && !file) {
		throw new AppError(400, "Nothing to update");
	}

	if (fields.parentId) {
		await assertValidParent(storeId, fields.parentId, category._id);
		// A category that has children cannot become a child itself.
		if (await Category.exists({ storeId, parentId: category._id })) {
			throw new AppError(400, "A category with subcategories cannot be moved");
		}
	}

	category.set(fields); // the slug stays the same when the name changes
	const oldPublicId = category.imagePublicId;
	let newImage = null;
	if (file) {
		newImage = await uploadImage(file.buffer, imageFolder(storeId));
		category.image = newImage.url;
		category.imagePublicId = newImage.publicId;
	} else if (removeImage) {
		category.image = null;
		category.imagePublicId = null;
	}

	try {
		await category.save();
	} catch (err) {
		await deleteImage(newImage?.publicId);
		throw err;
	}
	if (file || removeImage) await deleteImage(oldPublicId);

	logger.info({ storeId, categoryId: category._id }, "category updated");
	return category;
}

export async function deleteCategoryForStore(storeId, id) {
	const category = await findCategoryForStore(storeId, id);
	if (await Category.exists({ storeId, parentId: category._id })) {
		throw new AppError(409, "Delete or move its subcategories first");
	}
	const productCount = await Product.countDocuments({
		categoryId: category._id,
		storeId,
	});
	if (productCount > 0) {
		throw new AppError(
			409,
			"This category has products. Move or delete them first.",
		);
	}
	await category.deleteOne();
	await deleteImage(category.imagePublicId);
	logger.info({ storeId, categoryId: category._id }, "category deleted");
}
