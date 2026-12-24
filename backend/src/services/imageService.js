import cloudinary from "../config/cloudinary.js";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { AppError } from "../utils/AppError.js";

function assertCloudinary() {
	const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
		env;
	if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
		throw new AppError(500, "image storage is not configured");
	}
}
export function uploadImage(buffer, folder) {
	assertCloudinary();
	return new Promise((resolve, reject) => {
		const stream = cloudinary.uploader.upload_stream(
			{ folder, resource_type: "image" },
			(err, result) => {
				if (err) {
					logger.error({ err }, "cloudinary upload failed");
					return reject(new AppError(502, "image upload failed"));
				}
				resolve({ url: result.secure_url, publicId: result.public_id });
			},
		);
		stream.end(buffer);
	});
}

export async function deleteImage(publicId) {
	if (!publicId) return;
	try {
		await cloudinary.uploader.destroy(publicId);
	} catch (err) {
		logger.warn({ err, publicId }, "cloudinary delete failed");
	}
}
