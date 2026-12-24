// Turns the page's URL search params into the query string sent to the
// filter API. Only known names pass; the backend checks every value again.
const SIMPLE = ["q", "category", "min", "max", "sale", "inStock", "sort", "page"];

export function filterQuery(searchParams, { category } = {}) {
	const qs = new URLSearchParams();
	for (const [key, raw] of Object.entries(searchParams ?? {})) {
		if (!SIMPLE.includes(key) && !key.startsWith("o.")) continue;
		const values = (Array.isArray(raw) ? raw : [raw]).filter((v) => typeof v === "string" && v.trim());
		if (key === "category" && category) continue;
		for (const v of values.slice(0, 20)) qs.append(key, v.trim().slice(0, 80));
	}
	if (category) qs.set("category", category);
	if (qs.get("sort") === "newest") qs.delete("sort");
	if (qs.get("page") === "1") qs.delete("page");
	return qs.toString();
}

// Same query without the fixed category (for links on a category page).
export function pageQuery(qs, { dropCategory = false } = {}) {
	const p = new URLSearchParams(qs);
	if (dropCategory) p.delete("category");
	return p;
}
