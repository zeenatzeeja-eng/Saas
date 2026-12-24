import { cache } from "react";
import { StoreShell } from "./StoreShell";
import { HomeSections } from "./home/HomeSections";
import { formatPrice } from "./format";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

// Fetchers are wrapped in cache(): generateMetadata and the page share one
// request per render instead of calling the API twice.

// Fetches the public store data on the server. No login is required.
export const getPublicStore = cache(async function getPublicStore(slug) {
	const res = await fetch(`${API_URL}/api/public/stores/${slug}`, {
		cache: "no-store",
	});
	if (res.status === 404) return null;
	if (!res.ok) throw new Error("Could not load store");
	return res.json();
});

// Fetches one active product. Returns null if the store or product does not exist.
export const getPublicProduct = cache(async function getPublicProduct(slug, id) {
	const res = await fetch(
		`${API_URL}/api/public/stores/${slug}/products/${encodeURIComponent(id)}`,
		{ cache: "no-store" },
	);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error("Could not load product");
	return res.json();
});

export { formatPrice };

// Search, filter and browse products ("All products" and category pages).
// `qs` is a ready query string (see filters/filterParams.js).
export const searchPublicProducts = cache(async function searchPublicProducts(slug, qs = "") {
	const res = await fetch(`${API_URL}/api/public/stores/${slug}/products${qs ? `?${qs}` : ""}`, { cache: "no-store" });
	if (res.status === 404) return null;
	if (!res.ok) throw new Error("Could not load products");
	return res.json();
});

export { optimizeImage, ProductGrid } from "./productCards";

// Home page: announcement (in the shell) + the seller's sections.
export function StorePageView({ data, previewKey }) {
	return (
		<StoreShell data={data} previewKey={previewKey}>
			<HomeSections sections={data.sections} slug={data.store.slug} />
		</StoreShell>
	);
}
