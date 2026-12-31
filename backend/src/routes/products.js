import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireStore } from "../middleware/requireStore.js";
import { productImages } from "../middleware/productImages.js";
import * as products from "../controllers/productController.js";
import { validate } from "../middleware/validate.js";
import { aiWriteLimiter } from "../middleware/rateLimit.js";
import { productDescriptionSchema } from "../validators/ai.js";
import { aiWritingStatus, describeProduct } from "../services/aiWritingService.js";

const router = Router();
router.use(authenticate, requireRole("store_admin"), requireStore);

router.get("/", products.list);
// AI product descriptions (before "/:id", so these paths are not read as product ids).
router.get("/ai-description/status", async (req, res) => {
	res.json(await aiWritingStatus(req.user.storeId));
});
router.post("/ai-description", aiWriteLimiter, validate(productDescriptionSchema), async (req, res) => {
	res.json(await describeProduct(req.user.storeId, req.body));
});
router.post("/", productImages, products.create);
router.get("/:id", products.getOne);
router.patch("/:id", productImages, products.update);
router.delete("/:id", products.remove);

export default router;
