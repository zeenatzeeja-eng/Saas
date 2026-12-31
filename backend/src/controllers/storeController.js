import {
	findStoreForUser,
	createStoreForUser,
} from "../services/storeService.js";
import { toPublicPlan } from "../services/planService.js";

const publicStore = (store, plan) => ({
	id: store._id,
	name: store.name,
	slug: store.slug,
	status: store.status,
	logo: store.logo ?? null,
	contact: store.contact ?? {},
	plan: toPublicPlan(plan),
	subscription: {
		status: store.subscription?.status ?? "active",
		provider: store.subscription?.provider ?? "none",
		currentPeriodEnd: store.subscription?.currentPeriodEnd ?? null,
	},
	createdAt: store.createdAt,
});

export async function createStore(req, res) {
	const { store, plan } = await createStoreForUser(req.user, req.body.name);
	res.status(201).json({ store: publicStore(store, plan) });
}

export async function getMyStore(req, res) {
	const found = await findStoreForUser(req.user);
	if (!found) {
		return res
			.status(404)
			.json({ error: { message: "You have not created a store yet" } });
	}
	res.json({ store: publicStore(found.store, found.plan) });
}
