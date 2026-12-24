import {
	findStoreForUser,
	createStoreForUser,
} from "../services/storeService.js";

const publicStore = (store, plan) => ({
	id: store._id,
	name: store.name,
	slug: store.slug,
	status: store.status,
	logo: store.logo ?? null,
	contact: store.contact ?? {},
	plan: { key: plan.key, name: plan.name, limits: plan.limits },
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
