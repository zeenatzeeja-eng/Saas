// Section types the seller can add to the home page. Defaults mirror
// backend/src/validators/home.js (the backend fills anything missing too).

export const BADGE_ICONS = [
	{ value: "cod", label: "Cash on Delivery" },
	{ value: "delivery", label: "Delivery" },
	{ value: "returns", label: "Returns" },
	{ value: "original", label: "Original" },
	{ value: "support", label: "Support" },
	{ value: "secure", label: "Secure" },
	{ value: "gift", label: "Gift" },
	{ value: "leaf", label: "Natural" },
];

export const SECTION_TYPES = {
	hero: {
		label: "Hero banners",
		group: "promo",
		description: "Big banners at the top. Slideshow or one under another.",
		icon: "image",
		defaults: { layout: "slideshow", width: "contained", height: "medium", autoplay: true },
	},
	category_grid: {
		label: "Category grid",
		group: "products",
		description: "Your categories as cards, circles or photo tiles.",
		icon: "grid",
		defaults: { title: "Shop by category", categoryIds: [], style: "cards", columns: 4, showProducts: false },
	},
	product_collection: {
		label: "Product collection",
		group: "products",
		description: "New arrivals, best sellers, sale items, a category or hand-picked products.",
		icon: "products",
		defaults: {
			title: "New arrivals",
			source: "newest",
			categoryId: null,
			productIds: [],
			limit: 8,
			layout: "grid",
			columns: 4,
			showViewAll: true,
		},
	},
	trust_badges: {
		label: "Trust badges",
		group: "trust",
		description: "Cash on Delivery, easy returns, original products. Builds confidence.",
		icon: "check",
		defaults: {
			title: "",
			items: [
				{ icon: "cod", title: "Cash on Delivery", text: "Pay when your order arrives" },
				{ icon: "delivery", title: "Fast delivery", text: "Delivered all over Pakistan" },
				{ icon: "returns", title: "Easy returns", text: "Hassle-free returns" },
				{ icon: "original", title: "100% original", text: "Only authentic products" },
			],
		},
	},
	image_text: {
		label: "Image with text",
		group: "content",
		description: "A photo beside a heading and text. Great for your brand story.",
		icon: "layout",
		defaults: { image: "", title: "Our story", text: "", buttonLabel: "", link: "", imagePosition: "left" },
	},
	rich_text: {
		label: "Text block",
		group: "content",
		description: "A heading and a few lines of text, with an optional button.",
		icon: "text",
		defaults: { title: "", text: "", align: "center", buttonLabel: "", link: "" },
	},
	product_tabs: {
		label: "Product tabs",
		group: "products",
		description: "Tabs like New arrivals | Best sellers | On sale, in one block.",
		icon: "tabs",
		defaults: {
			title: "",
			tabs: [
				{ label: "New arrivals", source: "newest", categoryId: null },
				{ label: "Best sellers", source: "best_sellers", categoryId: null },
				{ label: "On sale", source: "sale", categoryId: null },
			],
			limit: 8,
			columns: 4,
		},
	},
	featured_product: {
		label: "Featured product",
		group: "products",
		description: "One product shown big, with its photos, price and a button.",
		icon: "star",
		defaults: { productId: null, title: "", text: "", buttonLabel: "Shop now", imagePosition: "left" },
	},
	promo_banners: {
		label: "Promo banners",
		group: "promo",
		description: "1 to 3 image cards side by side, like \"Lipsticks 20% off\".",
		icon: "columns",
		defaults: { items: [{ image: "", title: "", text: "", buttonLabel: "Shop now", link: "/products?sale=1" }], height: "medium" },
	},
	countdown: {
		label: "Sale countdown",
		group: "promo",
		description: "A live timer until your sale ends. Hides itself when time is up.",
		icon: "clock",
		defaults: { title: "Sale ends in", text: "", endsAt: "", buttonLabel: "Shop the sale", link: "/products?sale=1" },
	},
	testimonials: {
		label: "Customer reviews",
		group: "trust",
		description: "Real words from your happy customers, with star ratings.",
		icon: "star",
		defaults: { title: "What our customers say", items: [] },
	},
	faq: {
		label: "FAQ",
		group: "content",
		description: "Questions and answers that open on click. Cuts down on WhatsApp questions.",
		icon: "help",
		defaults: { title: "Frequently asked questions", items: [] },
	},
	video: {
		label: "Video",
		group: "content",
		description: "A YouTube or Vimeo video, like a tutorial or your brand story.",
		icon: "play",
		defaults: { title: "", url: "", text: "" },
	},
	blog_posts: {
		label: "Blog posts",
		group: "content",
		description: "Your latest blog posts as cards.",
		icon: "page",
		defaults: { title: "From our blog", limit: 3 },
	},
};

export const SECTION_GROUPS = [
	{ key: "products", label: "Products" },
	{ key: "promo", label: "Banners & promotions" },
	{ key: "content", label: "Content" },
	{ key: "trust", label: "Trust" },
];

export const MAX_SECTIONS = 20;

export function newSection(type) {
	return {
		id: Math.random().toString(36).slice(2, 10).padEnd(8, "0"),
		type,
		enabled: true,
		settings: structuredClone(SECTION_TYPES[type].defaults),
	};
}

// Short line under a section's name in the list.
export function sectionSummary(section) {
	const s = section.settings ?? {};
	switch (section.type) {
		case "hero":
			return `${s.layout === "slideshow" ? "Slideshow" : "Stacked"} · ${s.width === "full" ? "full width" : "boxed"}`;
		case "category_grid":
			return `${s.title || "No title"} · ${s.categoryIds?.length ? `${s.categoryIds.length} picked` : "all categories"}`;
		case "product_collection": {
			const src = { newest: "Newest", best_sellers: "Best sellers", sale: "On sale", category: "One category", manual: "Hand-picked" }[s.source];
			return `${s.title || "No title"} · ${src}`;
		}
		case "trust_badges":
			return `${s.items?.length ?? 0} badges`;
		case "product_tabs":
			return `${s.tabs?.length ?? 0} tabs · ${s.tabs?.map((t) => t.label).join(", ")}`;
		case "featured_product":
			return s.productId ? s.title || "1 product" : "No product picked · hidden";
		case "promo_banners": {
			const n = s.items?.filter((i) => i.image).length ?? 0;
			return n ? `${n} banner${n > 1 ? "s" : ""}` : "No images yet · hidden";
		}
		case "countdown": {
			if (!s.endsAt) return "No end time · hidden";
			const end = new Date(s.endsAt);
			if (end <= new Date()) return "Ended · hidden";
			return `Ends ${end.toLocaleString("en-PK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}`;
		}
		case "testimonials":
			return s.items?.length ? `${s.items.length} review${s.items.length > 1 ? "s" : ""}` : "No reviews yet · hidden";
		case "faq":
			return s.items?.length ? `${s.items.length} question${s.items.length > 1 ? "s" : ""}` : "No questions yet · hidden";
		case "video":
			return s.url ? s.title || "Video" : "No video link · hidden";
		case "blog_posts":
			return `${s.title || "No title"} · latest ${s.limit}`;
		default:
			return s.title || "No title";
	}
}
