import { URL } from "node:url";
import mongoose from "mongoose";
import { Category } from "../models/Category.js";
import { Product } from "../models/Product.js";
import { Store } from "../models/Store.js";
import { AppError } from "../utils/AppError.js";
import { deleteImage } from "./imageService.js";
import { PREMIUM_THEMES, publicTheme, STYLE_DEFAULTS } from "../validators/theme.js";
import { assertFeature, canUse, currentPlan } from "./accessService.js";
import { starterHome } from "../validators/home.js";
import { availablePayments } from "./orderService.js";
import { publicAnnouncement, resolveHome } from "./homeService.js";

// Store details every storefront page needs (header logo, footer contact, checkout options).
const STORE_FIELDS = "name slug logo contact payments returnDays planId subscription branding tracking";
// Premium perks follow the plan that applies right now: after a downgrade the badge
// comes back and tracking stops, but the saved settings stay for an upgrade.
async function storeInfo(store) {
	const plan = await currentPlan(store);
	const tracking = canUse(plan, "tracking")
		? { metaPixelId: store.tracking?.metaPixelId || null, gaMeasurementId: store.tracking?.gaMeasurementId || null }
		: null;
	return {
		name: store.name,
		slug: store.slug,
		logo: store.logo ?? null,
		contact: {
			phone: store.contact?.phone ?? "",
			whatsapp: store.contact?.whatsapp ?? "",
			email: store.contact?.email ?? "",
			address: store.contact?.address ?? "",
			city: store.contact?.city ?? "",
		},
		payments: availablePayments(store),
		returnDays: store.returnDays ?? 7,
		showPoweredBy: !(canUse(plan, "removeBranding") && store.branding?.hidePoweredBy),
		tracking: tracking && (tracking.metaPixelId || tracking.gaMeasurementId) ? tracking : null,
	};
}

export const bannerFolder = (storeId) => `saas/${storeId}/banners`;

// Cloudinary public_id from one of our own banner URLs, e.g.
// https://res.cloudinary.com/<cloud>/image/upload/v123/saas/<store>/banners/abc.jpg
// -> "saas/<store>/banners/abc". Returns null for any URL outside this store's
// banner folder, so a seller can never delete someone else's image.
export function bannerPublicId(url, storeId) {
	let path;
	try {
		const parsed = new URL(url);
		if (parsed.hostname !== "res.cloudinary.com") return null;
		path = decodeURIComponent(parsed.pathname);
	} catch {
		return null;
	}
	const folder = `${bannerFolder(storeId)}/`;
	const start = path.indexOf(`/${folder}`);
	if (start === -1) return null;
	const file = path.slice(start + 1);
	return file.replace(/\.[a-z0-9]+$/i, "");
}

// Maps a product into the card shape used by the storefront.
function toProductCard(p) {
	return {
		id: String(p._id),
		name: p.name,
		slug: p.slug,
		price: p.price,
		comparePrice: p.comparePrice ?? null,
		image: p.images[0]?.url ?? null,
		inStock: p.stock > 0,
	};
}

// Public: active store with visible banners, menus, pages, active sections and active products only.
export async function getPublicStore(slug) {
	const store = await Store.findOne({ slug, status: "active" }).select(
		`${STORE_FIELDS} home banners menus pages theme`,
	);
	if (!store) throw new AppError(404, "Store not found");
	return storePage(store, store.home);
}

// Seller's own home page with the unpublished draft (Customize preview).
export async function getStorePreview(storeId) {
	const store = await Store.findById(storeId).select(`${STORE_FIELDS} home homeDraft banners menus pages theme`);
	if (!store) throw new AppError(404, "Store not found");
	return storePage(store, store.homeDraft ?? store.home);
}

async function storePage(store, layout) {
	// Only banners marked as visible reach the storefront.
	const banners = store.banners
		.filter((b) => b.show)
		.map((b) => ({
			image: b.image,
			device: b.device,
			link: b.link,
			title: b.title,
			text: b.text,
			buttonLabel: b.buttonLabel,
		}));

	const home = await resolveHome(store, layout, banners);

	return {
		store: await storeInfo(store),
		theme: publicTheme(store.theme, layout?.style),
		announcement: home.announcement,
		menus: {
			header: mapMenuForStorefront(store.menus.header, store.slug),
			footer: mapMenuForStorefront(store.menus.footer, store.slug),
		},
		pages: store.pages
			.filter((p) => p.published)
			.map((p) => ({
				title: p.title,
				slug: p.slug,
				content: p.content,
				showInHeader: p.showInHeader,
				showInFooter: p.showInFooter,
			})),
		sections: home.sections,
	};
}

// Public: one active category with its products (used by the category page).
export async function getPublicCategory(slug, categorySlug) {
	const store = await Store.findOne({ slug, status: "active" }).select(
		`_id ${STORE_FIELDS} menus pages theme home`,
	);
	if (!store) throw new AppError(404, "Store not found");

	const category = await Category.findOne({
		storeId: store._id,
		slug: categorySlug,
		isActive: true,
	}).select("name slug image");
	if (!category) throw new AppError(404, "Category not found");

	const children = await Category.find({
		storeId: store._id,
		parentId: category._id,
		isActive: true,
	}).select("_id");
	const categoryIds = [category._id, ...children.map((c) => c._id)];

	const products = await Product.find({
		storeId: store._id,
		isActive: true,
		categoryId: { $in: categoryIds },
	}).sort({ createdAt: -1 });

	return {
		store: await storeInfo(store),
		theme: publicTheme(store.theme, store.home?.style),
		announcement: publicAnnouncement(store.home, store.slug),
		category: {
			name: category.name,
			slug: category.slug,
			image: category.image,
		},
		menus: {
			header: mapMenuForStorefront(store.menus.header, store.slug),
			footer: mapMenuForStorefront(store.menus.footer, store.slug),
		},
		pages: store.pages
			.filter((p) => p.published)
			.map((p) => ({
				title: p.title,
				slug: p.slug,
				content: p.content,
				showInHeader: p.showInHeader,
				showInFooter: p.showInFooter,
			})),
		products: products.map(toProductCard),
	};
}

// Public: one active product inside an active store.
export async function getPublicProduct(slug, id) {
	const store = await Store.findOne({ slug, status: "active" }).select(
		`_id ${STORE_FIELDS} menus theme home`,
	);
	if (!store) throw new AppError(404, "Store not found");
	if (!mongoose.isValidObjectId(id)) throw new AppError(404, "Product not found");

	const product = await Product.findOne({
		_id: id,
		storeId: store._id,
		isActive: true,
	});
	if (!product) throw new AppError(404, "Product not found");

	return {
		store: await storeInfo(store),
		theme: publicTheme(store.theme, store.home?.style),
		announcement: publicAnnouncement(store.home, store.slug),
		menus: {
			header: mapMenuForStorefront(store.menus.header, store.slug),
			footer: mapMenuForStorefront(store.menus.footer, store.slug),
		},
		product: {
			id: String(product._id),
			name: product.name,
			slug: product.slug,
			description: product.description,
			price: product.price,
			comparePrice: product.comparePrice ?? null,
			sku: product.sku ?? null,
			stock: product.stock,
			inStock: product.stock > 0,
			images: product.images.map((img) => ({ url: img.url })),
			options: product.options ?? [],
			// Only variants the seller has switched on are sold.
			variants: (product.variants ?? [])
				.filter((v) => v.isActive)
				.map((v) => ({
					id: String(v._id),
					values: v.values,
					title: v.values.join(" / "),
					price: v.price,
					comparePrice: v.comparePrice ?? null,
					stock: v.stock,
					inStock: v.stock > 0,
				})),
		},
	};
}

// Seller appearance: banners, pages and menus.
export async function getAppearance(storeId) {
	const store = await Store.findById(storeId).select("banners pages menus");
	if (!store) throw new AppError(404, "Store not found");
	return {
		banners: store.banners,
		pages: store.pages,
		menus: store.menus,
	};
}

export async function saveAppearance(storeId, data) {
	const store = await Store.findById(storeId);
	if (!store) throw new AppError(404, "Store not found");
	const kept = new Set(data.banners.map((b) => b.image));
	const removed = store.banners
		.map((b) => b.image)
		.filter((image) => !kept.has(image));

	store.banners = data.banners;
	store.pages = data.pages;
	store.menus = data.menus;
	await store.save();

	// Saved first; only then remove images of banners the seller deleted.
	await Promise.all(
		removed.map((image) => deleteImage(bannerPublicId(image, storeId))),
	);
	return getAppearance(storeId);
}
// Converts one menu item into a store-relative href.
// Returns null when the item has no link (label only).
export function resolveMenuHref(item, slug) {
	switch (item.targetType) {
		case "page":
			return item.targetRef ? `/${slug}/pages/${item.targetRef}` : null;
		case "category":
			return item.targetRef ? `/${slug}/categories/${item.targetRef}` : null;
		case "product":
			return item.targetRef ? `/${slug}/products/${item.targetRef}` : null;
		case "custom":
			return item.url || null;
		default:
			return null;
	}
}

// Maps a stored menu list into the public shape, with the resolved href.
export function mapMenuForStorefront(list, slug) {
	return (list ?? []).map((item) => ({
		label: item.label,
		href: resolveMenuHref(item, slug),
	}));
}

export async function getTheme(storeId) {
	const store = await Store.findById(storeId).select("theme home");
	if (!store) throw new AppError(404, "Store not found");
	return publicTheme(store.theme, store.home?.style);
}

// Applies a theme. The seller's style tweaks are reset so the new theme's own
// look shows. layout "starter" puts the theme's starting sections in a draft
// (the live home page only changes when the seller publishes).
export async function saveTheme(storeId, { key, layout }) {
	const store = await Store.findById(storeId).select("theme home homeDraft");
	if (!store) throw new AppError(404, "Store not found");
	// A premium theme needs the plan, unless the store already uses it (kept after a downgrade).
	if (PREMIUM_THEMES.includes(key) && store.theme?.key !== key) await assertFeature(storeId, "premiumThemes");
	const live = store.home ?? starterHome();
	const draft = store.homeDraft ?? null;
	store.theme = { key, primaryColor: null };
	store.home = { ...live, style: { ...STYLE_DEFAULTS } };
	if (layout === "starter") {
		store.homeDraft = { announcement: (draft ?? live).announcement, style: { ...STYLE_DEFAULTS }, sections: starterHome(key).sections };
	} else if (draft) {
		store.homeDraft = { ...draft, style: { ...STYLE_DEFAULTS } };
	}
	store.markModified("home");
	store.markModified("homeDraft");
	await store.save();
	return { theme: publicTheme(store.theme, store.home.style), hasDraft: Boolean(store.homeDraft) };
}

// Header, footer and theme data every storefront page needs (used with the product filters).
export async function getPublicShell(slug) {
	const store = await Store.findOne({ slug, status: "active" }).select(`${STORE_FIELDS} menus theme home`);
	if (!store) throw new AppError(404, "Store not found");
	return {
		store: await storeInfo(store),
		theme: publicTheme(store.theme, store.home?.style),
		announcement: publicAnnouncement(store.home, store.slug),
		menus: {
			header: mapMenuForStorefront(store.menus.header, store.slug),
			footer: mapMenuForStorefront(store.menus.footer, store.slug),
		},
	};
}
