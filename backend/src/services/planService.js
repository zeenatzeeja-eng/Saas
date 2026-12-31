import { Plan } from "../models/Plan.js";
import { FEATURE_KEYS, LIMIT_KEYS, PLAN_DEFAULTS, PLAN_KEYS } from "../config/plans.js";

// { limits: { aiCredits: 10 } } -> [["limits.aiCredits", 10]]
function flatten(obj, prefix = "") {
	return Object.entries(obj).flatMap(([k, v]) => {
		const path = prefix ? `${prefix}.${k}` : k;
		return v !== null && typeof v === "object" && !Array.isArray(v) ? flatten(v, path) : [[path, v]];
	});
}

const readPath = (obj, path) => path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj);

// Har plan maujood ho, aur purane plans ke naye fields bhar do. Jo admin ne badla
// hai wo kabhi overwrite nahi hota. Runs at startup and in `npm run seed:plans`.
export async function syncPlans() {
	let added = 0;
	let updated = 0;
	for (const key of PLAN_KEYS) {
		const defaults = PLAN_DEFAULTS[key];
		const raw = await Plan.findOne({ key }).lean();
		if (!raw) {
			try {
				await Plan.create({ key, ...defaults });
				added += 1;
			} catch (err) {
				// Another server instance created it at the same moment: fine.
				if (err?.code !== 11000) throw err;
			}
			continue;
		}
		const missing = Object.fromEntries(flatten(defaults).filter(([path]) => readPath(raw, path) === undefined));
		if (Object.keys(missing).length) {
			await Plan.updateOne({ _id: raw._id }, { $set: missing });
			updated += 1;
		}
	}
	return { added, updated };
}

// The plan as the dashboard and admin pages see it.
export function toPublicPlan(plan) {
	const limit = (k) => {
		const v = plan.limits?.[k];
		return v === undefined ? 0 : v;
	};
	return {
		key: plan.key,
		name: plan.name,
		priceMonthly: plan.priceMonthly ?? 0,
		trialDays: plan.trialDays ?? 0,
		limits: Object.fromEntries(LIMIT_KEYS.map((k) => [k, limit(k)])),
		features: Object.fromEntries(FEATURE_KEYS.map((k) => [k, Boolean(plan.features?.[k])])),
	};
}
