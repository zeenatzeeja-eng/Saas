import { URL } from "node:url";
import { cleanDescription } from "../utils/sanitizeDescription.js";

const DEVICES = ["Desktop", "Mobile"];
const TARGET_TYPES = ["page", "category", "product", "custom", "none"];
const MAX_BANNERS = 8;
const MAX_PAGES = 30;
const MAX_MENU_ITEMS = 40;
const PAGE_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const OBJECT_ID = /^[a-f\d]{24}$/i;

class AppearanceError extends Error {}

function cleanText(v, max) {
	return String(v ?? "")
		.trim()
		.slice(0, max);
}

// A link must stay inside the site ("/about", not "//evil.com") or be a full http(s) URL.
// Anything else (javascript:, data:, ...) is refused.
export function isSafeLink(value) {
	if (value.startsWith("/")) return !value.startsWith("//");
	try {
		const url = new URL(value);
		return url.protocol === "https:" || url.protocol === "http:";
	} catch {
		return false;
	}
}

// Images are shown to every shopper, so only https URLs are allowed.
export function isSafeImageUrl(value) {
	try {
		return new URL(value).protocol === "https:";
	} catch {
		return false;
	}
}

function safeLink(value, max, label) {
	const link = cleanText(value, max);
	if (link && !isSafeLink(link)) {
		throw new AppearanceError(
			`${label} must start with / or be a full http(s) link`,
		);
	}
	return link;
}

// Cleans one menu list. An item with a url but no targetType is treated as a
// custom link, so older clients that only send { label, url } keep working.
function cleanMenu(list, where) {
	if (list !== undefined && !Array.isArray(list)) {
		throw new AppearanceError(`${where} menu must be a list`);
	}
	// Items with no label show nothing on the store, so they are dropped.
	const items = (list ?? []).filter((item) => cleanText(item?.label, 40));
	if (items.length > MAX_MENU_ITEMS) {
		throw new AppearanceError(
			`${where} menu can have at most ${MAX_MENU_ITEMS} links`,
		);
	}
	return items.map((item, i) => {
		const n = `${where} menu item ${i + 1}`;
		let targetType = item?.targetType;
		if (targetType === undefined) targetType = item?.url ? "custom" : "none";
		if (!TARGET_TYPES.includes(targetType)) {
			throw new AppearanceError(`${n}: unknown link type`);
		}
		const label = cleanText(item.label, 40);

		if (targetType === "custom") {
			const url = safeLink(item.url, 200, `${n} link`);
			if (!url) throw new AppearanceError(`${n} needs a link`);
			return { label, targetType, targetRef: "", url };
		}
		if (targetType === "none") {
			return { label, targetType, targetRef: "", url: "" };
		}
		const targetRef = cleanText(item.targetRef, 80).toLowerCase();
		if (!targetRef) throw new AppearanceError(`${n}: choose where it links to`);
		if (targetType === "product" && !OBJECT_ID.test(targetRef)) {
			throw new AppearanceError(`${n}: invalid product`);
		}
		if (targetType !== "product" && !PAGE_SLUG.test(targetRef)) {
			throw new AppearanceError(`${n}: invalid ${targetType}`);
		}
		return { label, targetType, targetRef, url: "" };
	});
}

function cleanBanners(list) {
	if (list !== undefined && !Array.isArray(list)) {
		throw new AppearanceError("banners must be a list");
	}
	const banners = list ?? [];
	if (banners.length > MAX_BANNERS) {
		throw new AppearanceError(`At most ${MAX_BANNERS} banners`);
	}
	return banners.map((b, i) => {
		const image = cleanText(b?.image, 500);
		if (!image) throw new AppearanceError("Every banner needs an image");
		if (!isSafeImageUrl(image)) {
			throw new AppearanceError(`Banner ${i + 1}: image must be an https URL`);
		}
		return {
			image,
			device: DEVICES.includes(b.device) ? b.device : "Desktop",
			link: safeLink(b.link, 200, `Banner ${i + 1} link`),
			show: b.show !== false,
			title: cleanText(b.title, 80),
			text: cleanText(b.text, 160),
			buttonLabel: cleanText(b.buttonLabel, 30),
		};
	});
}

function cleanPages(list) {
	if (list !== undefined && !Array.isArray(list)) {
		throw new AppearanceError("pages must be a list");
	}
	const pages = list ?? [];
	if (pages.length > MAX_PAGES) {
		throw new AppearanceError(`At most ${MAX_PAGES} pages`);
	}
	const cleaned = pages.map((p, i) => {
		const title = cleanText(p?.title, 80);
		if (title.length < 2) {
			throw new AppearanceError(`Page ${i + 1}: title must be at least 2 characters`);
		}
		const slug = cleanText(p.slug, 80).toLowerCase();
		if (!PAGE_SLUG.test(slug)) {
			throw new AppearanceError(
				`Page "${title}": URL can only use letters, numbers and dashes`,
			);
		}
		return {
			title,
			slug,
			content: cleanDescription(String(p.content ?? "")).slice(0, 20000),
			showInHeader: p.showInHeader === true,
			showInFooter: p.showInFooter === true,
			published: p.published !== false,
		};
	});
	const slugs = cleaned.map((p) => p.slug);
	if (new Set(slugs).size !== slugs.length) {
		throw new AppearanceError("Each page needs a unique URL");
	}
	return cleaned;
}

export function validateAppearance(body) {
	try {
		const menus = body?.menus ?? {};
		return {
			ok: true,
			data: {
				banners: cleanBanners(body?.banners),
				pages: cleanPages(body?.pages),
				menus: {
					header: cleanMenu(menus.header, "Header"),
					footer: cleanMenu(menus.footer, "Footer"),
				},
			},
		};
	} catch (err) {
		if (err instanceof AppearanceError) return { ok: false, message: err.message };
		throw err;
	}
}
