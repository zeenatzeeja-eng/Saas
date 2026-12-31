import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { validate } from "../middleware/validate.js";
import { adminPlanSchema, adminStorePlanSchema, adminStoreStatusSchema } from "../validators/settings.js";
import * as admin from "../services/adminService.js";
import * as manual from "../services/manualPaymentService.js";
import { manualSettingsSchema, rejectPaymentSchema } from "../validators/billing.js";
import { PAYMENT_REQUEST_STATUSES } from "../models/PaymentRequest.js";

// Platform owner only.
const router = Router();
router.use(authenticate, requireRole("super_admin"));

router.get("/stats", async (_req, res) => {
	res.json({ stats: await admin.platformStats() });
});
router.get("/stores", async (req, res) => {
	const page = Math.max(1, Number(req.query.page) || 1);
	const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
	const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
	const status = ["active", "suspended"].includes(req.query.status) ? req.query.status : "";
	const { items, total } = await admin.listStores({ q, status, page, limit });
	res.json({ stores: items, total, page, limit });
});
router.patch("/stores/:id/status", validate(adminStoreStatusSchema), async (req, res) => {
	res.json({ store: await admin.setStoreStatus(req.params.id, req.body.status, req.user._id) });
});
router.patch("/stores/:id/plan", validate(adminStorePlanSchema), async (req, res) => {
	res.json({ store: await admin.setStorePlan(req.params.id, req.body.plan) });
});
router.get("/plans", async (_req, res) => {
	res.json({ plans: await admin.listPlans() });
});
router.put("/plans/:key", validate(adminPlanSchema), async (req, res) => {
	res.json({ plan: await admin.updatePlan(req.params.key, req.body) });
});

// Plan payments by bank transfer / JazzCash (docs/premium-plans.md, step 4b).
router.get("/payments", async (req, res) => {
	const page = Math.max(1, Number(req.query.page) || 1);
	const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
	const status = PAYMENT_REQUEST_STATUSES.includes(req.query.status) ? req.query.status : "";
	const { items, total } = await manual.listPayments({ status, page, limit });
	res.json({ payments: items, total, page, limit });
});
router.post("/payments/:id/approve", async (req, res) => {
	res.json({ payment: await manual.approvePayment(req.params.id, req.user._id) });
});
router.post("/payments/:id/reject", validate(rejectPaymentSchema), async (req, res) => {
	res.json({ payment: await manual.rejectPayment(req.params.id, req.user._id, req.body.reason) });
});
router.get("/settings/manual-payment", async (_req, res) => {
	res.json({ manualPayment: await manual.getManualSettings() });
});
router.put("/settings/manual-payment", validate(manualSettingsSchema), async (req, res) => {
	res.json({ manualPayment: await manual.saveManualSettings(req.body) });
});

export default router;
