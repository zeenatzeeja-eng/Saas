import { URL } from "node:url";
import { z } from "zod";
import { isSafeImageUrl, isSafeLink } from "./appearance.js";
import { STYLE_DEFAULTS, STYLE_OPTIONS } from "./theme.js";

// Home page layout: an announcement bar (shown above the header on every
// page) plus a list of sections. Each section type has its own settings;
// anything not listed here is dropped, and missing settings get defaults.

export const SECTION_TYPES = [
	"hero",
	"category_grid",
	"product_collection",
	"trust_badges",
	"image_text",
	"rich_text",
	"product_tabs",
	"promo_banners",
	"countdown",
	"featured_product",
	"testimonials",
	"faq",
	"video",
	"blog_posts",
];
export const BADGE_ICONS = ["cod", "returns", "original", "delivery", "support", "secure", "gift", "leaf"];
export const MAX_SECTIONS = 20;

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const text = (max) => z.string().trim().max(max, `Must be ${max} characters or less`);
const link = z
	.string()
	.trim()
	.max(500)
	.refine((v) => v === "" || isSafeLink(v), "Links must start with / or http(s)://")
	.default("");
const image = z
	.string()
	.trim()
	.max(1000)
	.refine((v) => v === "" || isSafeImageUrl(v), "Images must be https URLs")
	.default("");
const title = (fallback) => text(80).default(fallback);
const PRODUCT_SOURCES = ["newest", "best_sellers", "sale", "category", "manual"];

// YouTube or Vimeo link -> embed address. null when it is neither.
export function videoEmbed(url) {
	let u;
	try {
		u = new URL(String(url ?? "").trim());
	} catch {
		return null;
	}
	if (u.protocol !== "https:" && u.protocol !== "http:") return null;
	const host = u.hostname.replace(/^(www|m)\./, "");
	const ytId = /^[A-Za-z0-9_-]{11}$/;
	let id = null;
	if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
	else if (host === "youtube.com" || host === "youtube-nocookie.com") {
		id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] ?? null;
	} else if (host === "vimeo.com" || host === "player.vimeo.com") {
		const vid = u.pathname.match(/(?:^|\/)(\d{5,12})(?:\/|$)/)?.[1];
		return vid ? { provider: "vimeo", embedUrl: `https://player.vimeo.com/video/${vid}` } : null;
	}
	return id && ytId.test(id) ? { provider: "youtube", embedUrl: `https://www.youtube-nocookie.com/embed/${id}` } : null;
}

const settingsByType = {
	hero: z.object({
		layout: z.enum(["slideshow", "stacked"]).default("slideshow"),
		width: z.enum(["contained", "full"]).default("contained"),
		height: z.enum(["small", "medium", "large"]).default("medium"),
		autoplay: z.boolean().default(true),
	}),
	category_grid: z.object({
		title: title("Shop by category"),
		categoryIds: z.array(objectId).max(12).default([]),
		style: z.enum(["cards", "circles", "tiles"]).default("cards"),
		columns: z.number().int().min(2).max(6).default(4),
		showProducts: z.boolean().default(false),
	}),
	product_collection: z.object({
		title: title("New arrivals"),
		source: z.enum(["newest", "best_sellers", "sale", "category", "manual"]).default("newest"),
		categoryId: objectId.nullable().default(null),
		productIds: z.array(objectId).max(24).default([]),
		limit: z.number().int().min(2).max(12).default(8),
		layout: z.enum(["grid", "slider"]).default("grid"),
		columns: z.number().int().min(2).max(5).default(4),
		showViewAll: z.boolean().default(true),
	}),
	trust_badges: z.object({
		title: title(""),
		items: z
			.array(z.object({ icon: z.enum(BADGE_ICONS), title: text(40).min(1, "Badge title is required"), text: text(80).default("") }))
			.min(1, "Add at least one badge")
			.max(4, "Up to 4 badges")
			.default([
				{ icon: "cod", title: "Cash on Delivery", text: "Pay when your order arrives" },
				{ icon: "delivery", title: "Fast delivery", text: "Delivered all over Pakistan" },
				{ icon: "returns", title: "Easy returns", text: "Hassle-free returns" },
				{ icon: "original", title: "100% original", text: "Only authentic products" },
			]),
	}),
	image_text: z.object({
		image,
		title: title("Our story"),
		text: text(600).default(""),
		buttonLabel: text(30).default(""),
		link,
		imagePosition: z.enum(["left", "right"]).default("left"),
	}),
	rich_text: z.object({
		title: title(""),
		text: text(1000).default(""),
		align: z.enum(["left", "center"]).default("center"),
		buttonLabel: text(30).default(""),
		link,
	}),
	// Product rows behind tabs: "New arrivals | Best sellers | On sale".
	product_tabs: z.object({
		title: title(""),
		tabs: z
			.array(
				z.object({
					label: text(30).min(1, "Tab name is required"),
					source: z.enum(PRODUCT_SOURCES.filter((x) => x !== "manual")).default("newest"),
					categoryId: objectId.nullable().default(null),
				}),
			)
			.min(1, "Add at least one tab")
			.max(4, "Up to 4 tabs")
			.default([
				{ label: "New arrivals", source: "newest", categoryId: null },
				{ label: "Best sellers", source: "best_sellers", categoryId: null },
				{ label: "On sale", source: "sale", categoryId: null },
			]),
		limit: z.number().int().min(2).max(12).default(8),
		columns: z.number().int().min(2).max(5).default(4),
	}),
	// 1 to 3 image cards side by side ("Lipsticks 20% off", "New: serums").
	promo_banners: z.object({
		items: z
			.array(z.object({ image, title: text(60).default(""), text: text(120).default(""), buttonLabel: text(30).default(""), link }))
			.max(3, "Up to 3 promo banners")
			.default([]),
		height: z.enum(["small", "medium", "large"]).default("medium"),
	}),
	// Sale timer. endsAt is an ISO time; the section hides itself afterwards.
	countdown: z.object({
		title: title("Sale ends in"),
		text: text(200).default(""),
		endsAt: z
			.string()
			.trim()
			.max(40)
			.refine((v) => v === "" || !Number.isNaN(Date.parse(v)), "Pick a valid end date and time")
			.transform((v) => (v ? new Date(v).toISOString() : ""))
			.default(""),
		buttonLabel: text(30).default("Shop the sale"),
		link: link.default("/products?sale=1"),
	}),
	featured_product: z.object({
		productId: objectId.nullable().default(null),
		title: title(""),
		text: text(400).default(""),
		buttonLabel: text(30).default("Shop now"),
		imagePosition: z.enum(["left", "right"]).default("left"),
	}),
	// Real words from customers. Starts empty on purpose: no made-up reviews.
	testimonials: z.object({
		title: title("What our customers say"),
		items: z
			.array(
				z.object({
					name: text(60).min(1, "Customer name is required"),
					text: text(400).min(1, "Review text is required"),
					rating: z.number().int().min(1).max(5).default(5),
					location: text(40).default(""),
				}),
			)
			.max(9, "Up to 9 reviews")
			.default([]),
	}),
	faq: z.object({
		title: title("Frequently asked questions"),
		items: z
			.array(z.object({ question: text(160).min(1, "Question is required"), answer: text(1000).min(1, "Answer is required") }))
			.max(15, "Up to 15 questions")
			.default([]),
	}),
	video: z.object({
		title: title(""),
		url: z
			.string()
			.trim()
			.max(300)
			.refine((v) => v === "" || videoEmbed(v), "Paste a YouTube or Vimeo link")
			.default(""),
		text: text(300).default(""),
	}),
	blog_posts: z.object({
		title: title("From our blog"),
		limit: z.number().int().min(2).max(6).default(3),
	}),
};

const announcementSchema = z
	.object({
		enabled: z.boolean().default(false),
		messages: z
			.array(z.object({ text: text(120).min(1, "Announcement text is required"), link }))
			.max(3, "Up to 3 announcement messages")
			.default([]),
	})
	.default({ enabled: false, messages: [] });

// Brand color, fonts, corners, buttons, cards and header on top of the theme.
const styleSchema = z
	.object({
		primaryColor: z
			.string()
			.regex(/^#[0-9a-f]{6}$/i, "Brand color must look like #a1b2c3")
			.transform((v) => v.toLowerCase())
			.nullable()
			.default(null),
		fonts: z.enum(STYLE_OPTIONS.fonts).default("theme"),
		corners: z.enum(STYLE_OPTIONS.corners).default("theme"),
		buttons: z.enum(STYLE_OPTIONS.buttons).default("theme"),
		cards: z.enum(STYLE_OPTIONS.cards).default("theme"),
		header: z.enum(STYLE_OPTIONS.header).default("theme"),
	})
	.default({ ...STYLE_DEFAULTS });

const SECTION_ID = /^[a-z0-9]{6,24}$/;
const newId = () => Math.random().toString(36).slice(2, 10).padEnd(8, "0");

// Default settings for a new section of this type.
export function defaultSettings(type) {
	return settingsByType[type].parse({});
}

// Body: { announcement, style, sections: [{ id, type, enabled, settings }] }.
export function validateHome(body) {
	const a = announcementSchema.safeParse(body?.announcement ?? undefined);
	if (!a.success) return { ok: false, message: `Announcement bar: ${a.error.issues[0].message}` };
	const st = styleSchema.safeParse(body?.style ?? undefined);
	if (!st.success) return { ok: false, message: `Theme style: ${st.error.issues[0].message}` };

	const list = body?.sections;
	if (!Array.isArray(list)) return { ok: false, message: "sections must be a list" };
	if (list.length > MAX_SECTIONS) return { ok: false, message: `A home page can have up to ${MAX_SECTIONS} sections` };

	const sections = [];
	const seen = new Set();
	for (const [i, s] of list.entries()) {
		if (!s || !SECTION_TYPES.includes(s.type)) {
			return { ok: false, message: `Section ${i + 1}: unknown section type` };
		}
		const parsed = settingsByType[s.type].safeParse(s.settings ?? {});
		if (!parsed.success) {
			const issue = parsed.error.issues[0];
			const field = issue.path.length ? ` (${issue.path.join(".")})` : "";
			return { ok: false, message: `Section ${i + 1}${field}: ${issue.message}` };
		}
		let id = typeof s.id === "string" && SECTION_ID.test(s.id) ? s.id : newId();
		while (seen.has(id)) id = newId();
		seen.add(id);
		sections.push({ id, type: s.type, enabled: s.enabled !== false, settings: parsed.data });
	}
	return { ok: true, data: { announcement: a.data, style: st.data, sections } };
}

// Starting home layout of each theme (also used for brand-new stores).
// Only section types and settings; the seller's own banners, categories and
// products fill them.
const THEME_STARTERS = {
	blush: [
		["hero"],
		["trust_badges"],
		["category_grid", { style: "circles" }],
		["product_collection", { title: "New arrivals" }],
		["image_text", { title: "Our story" }],
		["product_collection", { title: "Best sellers", source: "best_sellers" }],
	],
	minimal: [
		["hero", { width: "full", height: "large" }],
		["product_collection", { title: "New in", columns: 3, limit: 6 }],
		["image_text", { title: "Made with care", imagePosition: "right" }],
		["product_collection", { title: "Most loved", source: "best_sellers", layout: "slider" }],
	],
	luxe: [
		["hero", { width: "full", height: "large" }],
		["product_collection", { title: "The collection", layout: "slider" }],
		["image_text", { title: "Our craft" }],
		["category_grid", { title: "Shop by category", style: "tiles", columns: 3 }],
	],
	botanical: [
		["hero"],
		["category_grid"],
		["product_collection", { title: "New arrivals" }],
		["image_text", { title: "Rooted in nature" }],
		["trust_badges"],
	],
	fresh: [
		["hero"],
		["category_grid", { style: "circles" }],
		["product_collection", { title: "Deals", source: "sale", layout: "slider" }],
		["product_collection", { title: "New arrivals" }],
		["trust_badges"],
	],
	lavender: [
		["hero"],
		["category_grid", { style: "circles" }],
		["product_collection", { title: "New arrivals" }],
		["rich_text", { title: "Welcome", text: "Tell your customers what makes your store special." }],
		["trust_badges"],
	],
	bold: [
		["hero", { width: "full" }],
		["product_collection", { title: "Hot deals", source: "sale" }],
		["category_grid", { title: "Shop the look", style: "tiles" }],
		["product_collection", { title: "Best sellers", source: "best_sellers", layout: "slider" }],
		["trust_badges"],
	],
	festive: [
		["hero"],
		["product_collection", { title: "Festive sale", source: "sale" }],
		["category_grid"],
		["trust_badges"],
		["product_collection", { title: "New arrivals" }],
	],
	clinical: [
		["hero"],
		[
			"trust_badges",
			{
				items: [
					{ icon: "original", title: "100% original", text: "Only authentic products" },
					{ icon: "secure", title: "Secure checkout", text: "Your details stay safe" },
					{ icon: "support", title: "Expert support", text: "Ask us before you buy" },
					{ icon: "delivery", title: "Fast delivery", text: "Delivered all over Pakistan" },
				],
			},
		],
		["category_grid", { title: "Shop by concern" }],
		["product_collection", { title: "Best sellers", source: "best_sellers" }],
		["rich_text", { title: "Skincare made simple", text: "Tell your customers how to choose the right products." }],
	],
};

// Layout for a brand-new store (or a theme's starting layout).
export function starterHome(themeKey = "blush") {
	const recipe = THEME_STARTERS[themeKey] ?? THEME_STARTERS.blush;
	return {
		announcement: { enabled: false, messages: [] },
		style: { ...STYLE_DEFAULTS },
		sections: recipe.map(([type, settings = {}]) => ({
			id: newId(),
			type,
			enabled: true,
			settings: settingsByType[type].parse(settings),
		})),
	};
}

export { newId as newSectionId };
