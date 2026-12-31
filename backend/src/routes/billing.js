import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireStore } from "../middleware/requireStore.js";
import { validate } from "../middleware/validate.js";
import { getBillingOverview } from "../services/billingService.js";
import { choosePlan, openPortal, syncCheckout } from "../services/subscriptionService.js";
import { singleImageUpload } from "../middleware/upload.js";
import { submitPayment } from "../services/manualPaymentService.js";
import { choosePlanSchema, manualPaymentSchema, syncCheckoutSchema } from "../validators/billing.js";

// Seller billing (docs/premium-plans.md, steps 3 and 4).
const router = Router();
router.use(authenticate, requireRole("store_admin"), requireStore);

router.get("/", async (req, res) => {
	res.json({ billing: await getBillingOverview(req.user.storeId) });
});

// Upgrade: returns { url } for Stripe Checkout, or { changed: true } when an existing
// card subscription was switched to the new plan.
router.post("/checkout", validate(choosePlanSchema), async (req, res) => {
	const result = await choosePlan(req.user.storeId, req.user, req.body.plan);
	res.json(result.url ? { url: result.url } : { changed: true, billing: await getBillingOverview(req.user.storeId) });
});

// Back from Stripe Checkout: confirm with Stripe, then send the fresh billing page.
router.post("/checkout/sync", validate(syncCheckoutSchema), async (req, res) => {
	await syncCheckout(req.user.storeId, req.body.sessionId);
	res.json({ billing: await getBillingOverview(req.user.storeId) });
});

// Stripe's page to cancel the subscription or change the card.
router.post("/portal", async (req, res) => {
	res.json({ url: await openPortal(req.user.storeId) });
});

// Paid by bank transfer / JazzCash: receipt image ("image") + plan, method, reference.
// Waits for the super admin; the plan changes only when it is approved.
router.post("/manual", singleImageUpload, validate(manualPaymentSchema), async (req, res) => {
	await submitPayment(req.user.storeId, req.body, req.file);
	res.status(201).json({ billing: await getBillingOverview(req.user.storeId) });
});

export default router;
