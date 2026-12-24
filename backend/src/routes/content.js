import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireStore } from "../middleware/requireStore.js";
import { validate } from "../middleware/validate.js";
import { singleImageUpload } from "../middleware/upload.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { bulkSchema, postSchema } from "../validators/settings.js";
import * as blog from "../services/blogService.js";
import * as media from "../services/mediaService.js";
import { importProducts } from "../services/bulkService.js";
import { AppError } from "../utils/AppError.js";

// Seller content: blog posts, media library and bulk product import.
const router = Router();
router.use(authenticate, requireRole("store_admin"), requireStore);

const paging = (req) => ({
	page: Math.max(1, Number(req.query.page) || 1),
	limit: Math.min(60, Math.max(1, Number(req.query.limit) || 30)),
});

// Blog
router.get("/blog", async (req, res) => {
	res.json({ posts: (await blog.listPosts(req.user.storeId)).map((p) => blog.publicPost(p, false)) });
});
router.post("/blog", validate(postSchema), async (req, res) => {
	res.status(201).json({ post: blog.publicPost(await blog.createPost(req.user.storeId, req.body)) });
});
router.get("/blog/:id", async (req, res) => {
	res.json({ post: blog.publicPost(await blog.getPost(req.user.storeId, req.params.id)) });
});
router.put("/blog/:id", validate(postSchema), async (req, res) => {
	res.json({ post: blog.publicPost(await blog.updatePost(req.user.storeId, req.params.id, req.body)) });
});
router.delete("/blog/:id", async (req, res) => {
	await blog.deletePost(req.user.storeId, req.params.id);
	res.status(204).end();
});

// Media library
const mediaUploadLimiter = rateLimit({
	windowMs: 60 * 60 * 1000,
	max: 60,
	key: (req) => String(req.user?.storeId),
	message: "Too many uploads. Please try again later.",
});
router.get("/media", async (req, res) => {
	const { page, limit } = paging(req);
	const { items, total } = await media.listMedia(req.user.storeId, { page, limit });
	res.json({ media: items, total, page, limit });
});
router.post("/media", mediaUploadLimiter, singleImageUpload, async (req, res) => {
	if (!req.file) throw new AppError(400, "Choose an image");
	res.status(201).json({ media: media.publicMedia(await media.addMedia(req.user.storeId, req.file)) });
});
router.delete("/media/:id", async (req, res) => {
	await media.removeMedia(req.user.storeId, req.params.id);
	res.status(204).end();
});

// Bulk product import (rows already parsed from CSV in the browser)
router.post("/products/import", validate(bulkSchema), async (req, res) => {
	res.json(await importProducts(req.user.storeId, req.body.rows));
});

export default router;
