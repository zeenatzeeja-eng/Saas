// Helpers shared by the Pages and Navigation menu screens.

export const EMPTY_APPEARANCE = {
	banners: [],
	pages: [],
	menus: { header: [], footer: [] },
};

// "Return Policy!" -> "return-policy". Same rule the backend checks.
export function toSlug(text) {
	return String(text)
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 80);
}

// A slug not used by any other page: "faq", "faq-2", "faq-3"...
export function uniquePageSlug(base, pages, ignoreSlug = null) {
	const taken = new Set(pages.map((p) => p.slug).filter((s) => s !== ignoreSlug));
	const root = base || "page";
	if (!taken.has(root)) return root;
	for (let n = 2; ; n++) if (!taken.has(`${root}-${n}`)) return `${root}-${n}`;
}

// Same rule as the backend: a site path ("/sale") or a full http(s) link.
export function isSafeLink(value) {
	if (value.startsWith("/")) return !value.startsWith("//");
	return /^https?:\/\/\S+$/i.test(value);
}

// Menu links that point to a page follow it when its URL changes,
// and are removed when the page is deleted (newSlug = null).
export function relinkMenus(menus, oldSlug, newSlug) {
	const fix = (list) =>
		list
			.filter((m) => !(m.targetType === "page" && m.targetRef === oldSlug && !newSlug))
			.map((m) =>
				m.targetType === "page" && m.targetRef === oldSlug
					? { ...m, targetRef: newSlug }
					: m,
			);
	return { header: fix(menus.header), footer: fix(menus.footer) };
}

// Where a page is linked: "Header", "Footer", "Header + Footer" or "".
export function menuPlaces(menus, slug) {
	const has = (list) => list.some((m) => m.targetType === "page" && m.targetRef === slug);
	return [has(menus.header) && "Header", has(menus.footer) && "Footer"]
		.filter(Boolean)
		.join(" + ");
}
