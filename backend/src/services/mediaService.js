import mongoose from "mongoose";
import { Media } from "../models/Media.js";
import { AppError } from "../utils/AppError.js";
import { deleteImage, uploadImage } from "./imageService.js";

export const MAX_MEDIA = 500;

export const publicMedia = (m) => ({
	id: String(m._id),
	url: m.url,
	name: m.name,
	bytes: m.bytes,
	createdAt: m.createdAt,
});

export async function listMedia(storeId, { page, limit }) {
	const [items, total] = await Promise.all([
		Media.find({ storeId }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
		Media.countDocuments({ storeId }),
	]);
	return { items: items.map(publicMedia), total };
}

export async function addMedia(storeId, file) {
	if ((await Media.countDocuments({ storeId })) >= MAX_MEDIA) {
		throw new AppError(403, `Your media library is full (${MAX_MEDIA} images). Delete some first.`);
	}
	const uploaded = await uploadImage(file.buffer, `saas/${storeId}/media`);
	return Media.create({
		storeId,
		url: uploaded.url,
		publicId: uploaded.publicId,
		name: String(file.originalname ?? "").slice(0, 120),
		bytes: file.size ?? 0,
	});
}

export async function removeMedia(storeId, id) {
	const item = mongoose.isValidObjectId(id)
		? await Media.findOne({ _id: id, storeId }).select("+publicId")
		: null;
	if (!item) throw new AppError(404, "Image not found");
	await item.deleteOne();
	await deleteImage(item.publicId);
}
