import { apiFetch } from "@/lib/api";

// Home page layout: { live, draft }. The draft is private until published.
export function getHome() {
	return apiFetch("/api/storefront/home");
}

export function saveHomeDraft(layout) {
	return apiFetch("/api/storefront/home/draft", { method: "PUT", body: layout });
}

export function discardHomeDraft() {
	return apiFetch("/api/storefront/home/draft", { method: "DELETE" });
}

export function publishHome() {
	return apiFetch("/api/storefront/home/publish", { method: "POST" });
}

// Same data as the public home page, but built from the draft.
export function getHomePreview() {
	return apiFetch("/api/storefront/home/preview");
}

export function getAppearance() {
	return apiFetch("/api/storefront/appearance");
}

export function saveAppearance(data) {
	return apiFetch("/api/storefront/appearance", { method: "PUT", body: data });
}

export function uploadBannerImage(file) {
	const body = new FormData();
	body.append("image", file);
	return apiFetch("/api/storefront/banner-image", { method: "POST", body });
}

export function getTheme() {
	return apiFetch("/api/storefront/theme");
}

export function saveTheme(theme) {
	return apiFetch("/api/storefront/theme", { method: "PUT", body: theme });
}
