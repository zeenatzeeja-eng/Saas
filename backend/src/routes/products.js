import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireStore } from "../middleware/requireStore.js";
import { productImages } from "../middleware/productImages.js";
import * as products from "../controllers/productController.js";

const router = Router();
router.use(authenticate, requireRole("store_admin"), requireStore);

router.get("/", products.list);
router.post("/", productImages, products.create);
router.get("/:id", products.getOne);
router.patch("/:id", productImages, products.update);
router.delete("/:id", products.remove);

export default router;
