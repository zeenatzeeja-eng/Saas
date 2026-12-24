import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireStore } from "../middleware/requireStore.js";
import { singleImageUpload } from "../middleware/upload.js";
import { validate } from "../middleware/validate.js";
import {
	createCategorySchema,
	updateCategorySchema,
} from "../validators/category.js";
import {
	createCategory,
	listCategories,
	getCategory,
	updateCategory,
	deleteCategory,
} from "../controllers/categoryController.js";

const router = Router();
router.use(authenticate, requireRole("store_admin"), requireStore);

// upload runs before validate, because multer fills req.body from the form.
router.post(
	"/",
	singleImageUpload,
	validate(createCategorySchema),
	createCategory,
);
router.get("/", listCategories);
router.get("/:id", getCategory);
router.patch(
	"/:id",
	singleImageUpload,
	validate(updateCategorySchema),
	updateCategory,
);
router.delete("/:id", deleteCategory);

export default router;
