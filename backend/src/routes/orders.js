import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireStore } from "../middleware/requireStore.js";
import { validate } from "../middleware/validate.js";
import { manualOrderSchema, returnUpdateSchema, statusUpdateSchema } from "../validators/order.js";
import * as orders from "../controllers/orderController.js";

// Seller routes for orders, returns, abandoned carts and customers.
const router = Router();
router.use(authenticate, requireRole("store_admin"), requireStore);

router.get("/abandoned", orders.abandonedList);
router.post("/abandoned/:id/reminded", orders.abandonedReminded);
router.delete("/abandoned/:id", orders.abandonedDismiss);
router.get("/returns", orders.returnsList);
router.get("/customers", orders.customersList);

router.get("/", orders.list);
router.post("/", validate(manualOrderSchema), orders.createManual);
router.get("/:id", orders.getOne);
router.patch("/:id/status", validate(statusUpdateSchema), orders.updateStatus);
router.patch("/:id/return", validate(returnUpdateSchema), orders.returnUpdate);

export default router;
