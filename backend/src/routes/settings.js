import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireStore } from "../middleware/requireStore.js";
import { validate } from "../middleware/validate.js";
import { singleImageUpload } from "../middleware/upload.js";
import { attributesSchema, settingsSchema } from "../validators/settings.js";
import {
	getAttributes,
	getSettings,
	removeLogo,
	saveAttributes,
	saveLogo,
	saveSettings,
} from "../services/settingsService.js";
import { AppError } from "../utils/AppError.js";

const router = Router();
router.use(authenticate, requireRole("store_admin"), requireStore);

router.get("/", async (req, res) => {
	res.json({ settings: await getSettings(req.user.storeId) });
});
router.put("/", validate(settingsSchema), async (req, res) => {
	res.json({ settings: await saveSettings(req.user.storeId, req.body) });
});
router.post("/logo", singleImageUpload, async (req, res) => {
	if (!req.file) throw new AppError(400, "Choose an image");
	res.json({ settings: await saveLogo(req.user.storeId, req.file) });
});
router.get("/attributes", async (req, res) => {
	res.json({ attributes: await getAttributes(req.user.storeId) });
});
router.put("/attributes", validate(attributesSchema), async (req, res) => {
	res.json({ attributes: await saveAttributes(req.user.storeId, req.body.attributes) });
});
router.delete("/logo", async (req, res) => {
	res.json({ settings: await removeLogo(req.user.storeId) });
});

export default router;
