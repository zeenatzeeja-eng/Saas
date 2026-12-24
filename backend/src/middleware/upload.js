import multer from "multer";
import { AppError } from "../utils/AppError.js";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const uploader = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
	fileFilter: (req, file, cb) => {
		if (!ALLOWED_TYPES.includes(file.mimetype)) {
			return cb(new AppError(400, "Only jpg, png or webp images are allowed"));
		}
		cb(null, true);
	},
});

// multer errors have no status, so convert them or errorHandler returns 500.
export function singleImageUpload(req, res, next) {
	uploader.single("image")(req, res, (err) => {
		if (!err) return next();
		if (err instanceof multer.MulterError) {
			const message =
				err.code === "LIMIT_FILE_SIZE"
					? "Image must be 2 MB or smaller"
					: "Invalid image upload";
			return next(new AppError(400, message));
		}
		next(err);
	});
}
