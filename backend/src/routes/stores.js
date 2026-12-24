import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { validate } from "../middleware/validate.js";
import { createStoreSchema, nameIdeasSchema } from "../validators/store.js";
import { aiLimiter } from "../middleware/rateLimit.js";
import { aiEnabled, suggestStoreNames } from "../services/aiService.js";
import { createStore, getMyStore } from "../controllers/storeController.js";

const router = Router();
router.use(authenticate, requireRole("store_admin"));

router.post("/", validate(createStoreSchema), createStore);
router.get("/me", getMyStore);

// AI store name ideas (used during onboarding, before the store exists).
router.get("/name-ideas/status", (_req, res) => {
	res.json({ enabled: aiEnabled() });
});
router.post("/name-ideas", aiLimiter, validate(nameIdeasSchema), async (req, res) => {
	res.json({ names: await suggestStoreNames(req.body) });
});
export default router;
