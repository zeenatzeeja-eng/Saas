import multer from "multer";
import { AppError } from "../utils/AppError.js";

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

const upload = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: MAX_BYTES, files: 1 },
	fileFilter(req, file, cb) {
		if (!ALLOWED_TYPES.includes(file.mimetype)) {
			return cb(new AppError(400, "Only jpg, png or webp images are allowed"));
		}
		cb(null, true);
	},
}).single("image");

export function bannerImage(req, res, next) {
	upload(req, res, (err) => {
		if (!err) return next();
		if (err.status) {
			return res.status(err.status).json({ error: { message: err.message } });
		}
		if (err.code === "LIMIT_FILE_SIZE") {
			return res
				.status(400)
				.json({ error: { message: "Image must be 2 MB or smaller" } });
		}
		return res.status(400).json({ error: { message: err.message } });
	});
}
