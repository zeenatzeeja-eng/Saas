import { assertFeature } from "../services/accessService.js";

// One-line lock for a premium route, e.g. router.put("/tracking", requireFeature("tracking"), ...).
// Use after requireStore. A store whose plan lacks the feature gets 403 PLAN_REQUIRED.
export const requireFeature = (feature) => async (req, _res, next) => {
	await assertFeature(req.user.storeId, feature);
	next();
};
