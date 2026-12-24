import { BlogPost } from "../models/BlogPost.js";
import { Category } from "../models/Category.js";
import { Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { Store } from "../models/Store.js";
import { AppError } from "../utils/AppError.js";
import { logger } from "../config/logger.js";
import { defaultSettings, newSectionId, starterHome, validateHome, videoEmbed } from "../validators/home.js";

// ---- Seller: draft and publish ----

// Live layout plus the unpublished draft (null when there is none).
export async function getHomeForSeller(storeId) {
	const store = await Store.findById(storeId).select("home homeDraft");
	if (!store) throw new AppError(404, "Store not found");
	return { live: store.home ?? starterHome(), draft: store.homeDraft ?? null };
}

export async function saveHomeDraft(storeId, data) {
	const store = await Store.findByIdAndUpdate(storeId, { $set: { homeDraft: data } }, { returnDocument: "after" }).select("homeDraft");
	if (!store) throw new AppError(404, "Store not found");
	return store.homeDraft;
}

// The draft becomes what shoppers see.
export async function publishHome(storeId) {
	const store = await Store.findById(storeId).select("home homeDraft");
	if (!store) throw new AppError(404, "Store not found");
	if (!store.homeDraft) throw new AppError(400, "There are no changes to publish");
	// Checked again in case the rules changed since the draft was saved.
	const v = validateHome(store.homeDraft);
	if (!v.ok) throw new AppError(400, v.message);
	await Store.updateOne({ _id: storeId }, { $set: { home: v.data, homeDraft: null } });
	return v.data;
}

export async function discardHomeDraft(storeId) {
	await Store.updateOne({ _id: storeId }, { $set: { homeDraft: null } });
}

// ---- Storefront: turn a layout into ready-to-render data ----

function toProductCard(p) {
	return {
		id: String(p._id),
		name: p.name,
		slug: p.slug,
		price: p.price,
		comparePrice: p.comparePrice ?? null,
		image: p.images?.[0]?.url ?? null,
		inStock: p.stock > 0,
	};
}

const CARD_FIELDS = "name slug price comparePrice images stock";

// Sellers type store paths like "/products?sale=1"; the storefront lives
// under "/<slug>", so those get the store's address in front.
export function storeHref(slug, link) {
	if (!link) return "";
	if (!link.startsWith("/")) return link;
	if (link === `/${slug}` || link.startsWith(`/${slug}/`) || link.startsWith(`/${slug}?`)) return link;
	return `/${slug}${link === "/" ? "" : link}`;
}

// Announcement bar for every storefront page (null when switched off).
export function publicAnnouncement(home, slug) {
	const a = home?.announcement;
	if (!a?.enabled || !a.messages?.length) return null;
	return { messages: a.messages.map((m) => ({ text: m.text, link: storeHref(slug, m.link) })) };
}

async function collectionProducts(storeId, s, visibleCategoryIds) {
	const base = { storeId, isActive: true, categoryId: { $in: visibleCategoryIds } };
	const find = (filter, sort = { createdAt: -1 }) =>
		Product.find({ ...base, ...filter }).sort(sort).limit(s.limit).select(CARD_FIELDS).lean();

	switch (s.source) {
		case "sale":
			return find({ comparePrice: { $ne: null }, $expr: { $gt: ["$comparePrice", "$price"] } });
		case "category": {
			if (!s.categoryId) return [];
			const ids = await Category.find({
				storeId,
				isActive: true,
				$or: [{ _id: s.categoryId }, { parentId: s.categoryId }],
			}).distinct("_id");
			return ids.length ? find({ categoryId: { $in: ids } }) : [];
		}
		case "manual": {
			if (!s.productIds.length) return [];
			const found = await Product.find({ ...base, _id: { $in: s.productIds } }).select(CARD_FIELDS).lean();
			const byId = new Map(found.map((p) => [String(p._id), p]));
			return s.productIds.map((id) => byId.get(id)).filter(Boolean).slice(0, s.limit);
		}
		case "best_sellers": {
			// Most units sold in real orders; topped up with newest products while sales are few.
			const top = await Order.aggregate([
				{ $match: { storeId, status: { $nin: ["cancelled", "awaiting_payment"] } } },
				{ $unwind: "$items" },
				{ $group: { _id: "$items.productId", sold: { $sum: "$items.quantity" } } },
				{ $sort: { sold: -1 } },
				{ $limit: 50 },
			]);
			const found = await Product.find({ ...base, _id: { $in: top.map((t) => t._id) } }).select(CARD_FIELDS).lean();
			const byId = new Map(found.map((p) => [String(p._id), p]));
			const list = top.map((t) => byId.get(String(t._id))).filter(Boolean).slice(0, s.limit);
			if (list.length < s.limit) {
				const more = await find({ _id: { $nin: list.map((p) => p._id) } });
				list.push(...more.slice(0, s.limit - list.length));
			}
			return list;
		}
		default:
			return find({});
	}
}

function viewAllHref(slug, s, categories) {
	if (s.source === "sale") return `/${slug}/products?sale=1`;
	if (s.source === "category") {
		const c = categories.find((x) => String(x._id) === String(s.categoryId));
		return c ? `/${slug}/categories/${c.slug}` : `/${slug}/products`;
	}
	return `/${slug}/products`;
}

// Resolves every enabled section to the data it shows. Sections with nothing
// to show (no banners, no products...) are left out.
export async function resolveHome(store, home, banners) {
	const storeId = store._id;
	const sections = (home?.sections ?? []).filter((s) => s.enabled);
	const categories = await Category.find({ storeId, isActive: true })
		.sort({ sortOrder: 1, name: 1 })
		.select("name slug image parentId")
		.lean();
	const visibleIds = categories.map((c) => c._id);

	const out = [];
	for (const section of sections) {
		const s = { ...defaultSettings(section.type), ...section.settings };
		if ("link" in s) s.link = storeHref(store.slug, s.link);
		const base = { id: section.id, type: section.type, settings: s };

		if (section.type === "hero") {
			if (banners.length) out.push({ ...base, banners });
		} else if (section.type === "category_grid") {
			const picked = s.categoryIds.length
				? s.categoryIds.map((id) => categories.find((c) => String(c._id) === id)).filter(Boolean)
				: categories.filter((c) => !c.parentId);
			if (!picked.length) continue;
			const items = picked.map((c) => ({ id: String(c._id), name: c.name, slug: c.slug, image: c.image ?? null, products: [] }));
			if (s.showProducts) {
				for (const item of items) {
					const ids = categories.filter((c) => String(c._id) === item.id || String(c.parentId) === item.id).map((c) => c._id);
					const products = await Product.find({ storeId, isActive: true, categoryId: { $in: ids } })
						.sort({ createdAt: -1 })
						.limit(4)
						.select(CARD_FIELDS)
						.lean();
					item.products = products.map(toProductCard);
				}
			}
			out.push({ ...base, categories: items });
		} else if (section.type === "product_collection") {
			const products = await collectionProducts(storeId, s, visibleIds);
			if (products.length) {
				out.push({ ...base, products: products.map(toProductCard), viewAllHref: viewAllHref(store.slug, s, categories) });
			}
		} else if (section.type === "image_text") {
			// A heading alone is not enough: it waits for an image or text.
			if (s.image || s.text) out.push(base);
		} else if (section.type === "rich_text") {
			if (s.title || s.text) out.push(base);
		} else if (section.type === "product_tabs") {
			const tabs = [];
			for (const tab of s.tabs) {
				const t = { ...tab, productIds: [], limit: s.limit };
				const products = await collectionProducts(storeId, t, visibleIds);
				if (products.length) {
					tabs.push({ label: tab.label, products: products.map(toProductCard), viewAllHref: viewAllHref(store.slug, t, categories) });
				}
			}
			if (tabs.length) out.push({ ...base, tabs });
		} else if (section.type === "promo_banners") {
			const items = s.items.filter((i) => i.image).map((i) => ({ ...i, link: storeHref(store.slug, i.link) }));
			if (items.length) out.push({ ...base, settings: { ...s, items } });
		} else if (section.type === "countdown") {
			// Timer that already ended is not shown.
			if (s.endsAt && Date.parse(s.endsAt) > Date.now()) out.push(base);
		} else if (section.type === "featured_product") {
			if (!s.productId) continue;
			const p = await Product.findOne({ _id: s.productId, storeId, isActive: true, categoryId: { $in: visibleIds } })
				.select(CARD_FIELDS)
				.lean();
			if (p) {
				out.push({ ...base, product: { ...toProductCard(p), images: (p.images ?? []).slice(0, 3).map((i) => i.url) } });
			}
		} else if (section.type === "testimonials" || section.type === "faq") {
			if (s.items.length) out.push(base);
		} else if (section.type === "video") {
			const embed = videoEmbed(s.url);
			if (embed) out.push({ ...base, embedUrl: embed.embedUrl });
		} else if (section.type === "blog_posts") {
			const posts = await BlogPost.find({ storeId, published: true })
				.sort({ publishedAt: -1 })
				.limit(s.limit)
				.select("title slug excerpt coverImage publishedAt")
				.lean();
			if (posts.length) {
				out.push({
					...base,
					posts: posts.map((p) => ({
						id: String(p._id),
						title: p.title,
						slug: p.slug,
						excerpt: p.excerpt ?? "",
						coverImage: p.coverImage ?? null,
						publishedAt: p.publishedAt,
					})),
				});
			}
		} else {
			out.push(base);
		}
	}
	return { announcement: publicAnnouncement(home, store.slug), sections: out };
}

// ---- One-time upgrade of stores saved with the old section list ----

// Old layout: banners always on top, "banner" sections were text strips and
// "categories" sections showed tiles with product rows. Kept the same look.
export function convertOldLayout(oldSections = [], banners = []) {
	const sections = [];
	let announcement = { enabled: false, messages: [] };
	if (banners.length) sections.push({ id: newSectionId(), type: "hero", enabled: true, settings: {} });

	const sorted = [...oldSections].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
	for (const s of sorted) {
		const enabled = s.isActive !== false;
		if (s.type === "banner") {
			const words = String(s.bannerText || s.title || "").trim().slice(0, 120);
			if (!words) continue;
			if (!announcement.messages.length) {
				announcement = { enabled, messages: [{ text: words, link: "" }] };
			} else {
				sections.push({ id: newSectionId(), type: "rich_text", enabled, settings: { title: String(s.title ?? "").slice(0, 80), text: String(s.bannerText ?? "") } });
			}
		} else if (s.type === "categories") {
			sections.push({
				id: newSectionId(),
				type: "category_grid",
				enabled,
				settings: {
					title: String(s.title || "Shop by category").slice(0, 80),
					categoryIds: (s.categoryIds ?? []).map(String).slice(0, 12),
					showProducts: true,
				},
			});
		}
	}
	if (!sections.length && !oldSections.length) return starterHome();
	const v = validateHome({ announcement, sections });
	return v.ok ? v.data : starterHome();
}

export async function migrateHomeLayouts() {
	const raw = Store.collection;
	const cursor = raw.find({ home: { $exists: false } }, { projection: { sections: 1, banners: 1 } });
	let count = 0;
	for await (const doc of cursor) {
		const home = convertOldLayout(doc.sections ?? [], doc.banners ?? []);
		await raw.updateOne({ _id: doc._id, home: { $exists: false } }, { $set: { home, homeDraft: null }, $unset: { sections: "" } });
		count += 1;
	}
	if (count) logger.info({ stores: count }, "home layouts upgraded");
	return count;
}
