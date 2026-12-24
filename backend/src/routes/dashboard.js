import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireStore } from "../middleware/requireStore.js";
import * as dashboard from "../controllers/dashboardController.js";

const router = Router();
router.use(authenticate, requireRole("store_admin"), requireStore);

router.get("/summary", dashboard.summary);

export default router;
