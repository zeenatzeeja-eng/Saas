import { Store } from "../models/Store.js";
import { AppError } from "../utils/AppError.js";
import { deleteImage, uploadImage } from "./imageService.js";
import { stripeEnabled } from "./stripe.js";

const logoFolder = (storeId) => `saas/${storeId}/logo`;

function shape(store) {
	return {
		name: store.name,
		logo: store.logo ?? null,
		contact: {
			phone: store.contact?.phone ?? "",
			whatsapp: store.contact?.whatsapp ?? "",
			email: store.contact?.email ?? "",
			address: store.contact?.address ?? "",
			city: store.contact?.city ?? "",
		},
		payments: { cod: store.payments?.cod !== false, card: Boolean(store.payments?.card) },
		returnDays: store.returnDays ?? 7,
		stripeAvailable: stripeEnabled(),
		// Saved values; whether they take effect depends on the plan (storefront checks it).
		branding: { hidePoweredBy: Boolean(store.branding?.hidePoweredBy) },
		tracking: {
			metaPixelId: store.tracking?.metaPixelId ?? "",
			gaMeasurementId: store.tracking?.gaMeasurementId ?? "",
		},
	};
}

async function load(storeId) {
	const store = await Store.findById(storeId).select("+logoPublicId");
	if (!store) throw new AppError(404, "Store not found");
	return store;
}

export async function getSettings(storeId) {
	return shape(await load(storeId));
}

export async function saveSettings(storeId, data) {
	const store = await load(storeId);
	if (data.payments.card && !stripeEnabled()) {
		throw new AppError(400, "Card payments need Stripe keys on the server (STRIPE_SECRET_KEY)");
	}
	if (!data.payments.cod && !data.payments.card) {
		throw new AppError(400, "Keep at least one payment method on");
	}
	store.name = data.name;
	store.contact = data.contact;
	store.payments = data.payments;
	store.returnDays = data.returnDays;
	await store.save();
	return shape(store);
}

// Premium settings (routes lock them with requireFeature).
export async function saveBranding(storeId, { hidePoweredBy }) {
	const store = await load(storeId);
	store.branding = { hidePoweredBy };
	await store.save();
	return shape(store);
}

export async function saveTracking(storeId, { metaPixelId, gaMeasurementId }) {
	const store = await load(storeId);
	store.tracking = { metaPixelId, gaMeasurementId };
	await store.save();
	return shape(store);
}

// Logo URL is stored; the Cloudinary id is derived from the folder when replaced.
export async function saveLogo(storeId, file) {
	const store = await load(storeId);
	const uploaded = await uploadImage(file.buffer, logoFolder(storeId));
	const old = store.logoPublicId;
	store.logo = uploaded.url;
	store.logoPublicId = uploaded.publicId;
	await store.save();
	await deleteImage(old);
	return shape(store);
}

export async function removeLogo(storeId) {
	const store = await load(storeId);
	const old = store.logoPublicId;
	store.logo = null;
	store.logoPublicId = null;
	await store.save();
	await deleteImage(old);
	return shape(store);
}

// Saved option presets used by the product form ("Shade: Ruby, Nude, Coral").
export async function getAttributes(storeId) {
	const store = await Store.findById(storeId).select("attributes");
	if (!store) throw new AppError(404, "Store not found");
	return store.attributes ?? [];
}

export async function saveAttributes(storeId, attributes) {
	const names = attributes.map((a) => a.name.toLowerCase());
	if (new Set(names).size !== names.length) throw new AppError(400, "Each attribute needs a different name");
	const store = await Store.findById(storeId);
	if (!store) throw new AppError(404, "Store not found");
	store.attributes = attributes;
	await store.save();
	return store.attributes;
}
