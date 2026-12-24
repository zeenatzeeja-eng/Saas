import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireStore } from "../middleware/requireStore.js";
import { validate } from "../middleware/validate.js";
import { couponSchema } from "../validators/order.js";
import * as coupons from "../services/couponService.js";

const router = Router();
router.use(authenticate, requireRole("store_admin"), requireStore);

router.get("/", async (req, res) => {
	const list = await coupons.listCoupons(req.user.storeId);
	res.json({ coupons: list.map(coupons.publicCoupon) });
});
router.post("/", validate(couponSchema), async (req, res) => {
	res.status(201).json({ coupon: coupons.publicCoupon(await coupons.createCoupon(req.user.storeId, req.body)) });
});
router.put("/:id", validate(couponSchema), async (req, res) => {
	res.json({ coupon: coupons.publicCoupon(await coupons.updateCoupon(req.user.storeId, req.params.id, req.body)) });
});
router.delete("/:id", async (req, res) => {
	await coupons.deleteCoupon(req.user.storeId, req.params.id);
	res.status(204).end();
});

export default router;
