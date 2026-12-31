import { apiFetch } from "@/lib/api";

// params: categoryId, q (name search), stock ("in" | "out" | "low"),
// status ("active" | "hidden"), sale ("1"), page, limit
export function listProducts(params = {}) {
	const query = new URLSearchParams();
	for (const key of ["categoryId", "q", "stock", "status", "sale", "page", "limit"]) {
		if (params[key]) query.set(key, String(params[key]));
	}
	const qs = query.toString();
	return apiFetch(`/api/products${qs ? `?${qs}` : ""}`);
}

export function getProduct(id) {
	return apiFetch(`/api/products/${id}`);
}

export function createProduct(body) {
	return apiFetch("/api/products", { method: "POST", body });
}

export function updateProduct(id, body) {
	return apiFetch(`/api/products/${id}`, { method: "PATCH", body });
}

export function deleteProduct(id) {
	return apiFetch(`/api/products/${id}`, { method: "DELETE" });
}

// Saved option presets (Shade, Size...) for the variants editor.
export function getAttributes() {
	return apiFetch("/api/settings/attributes");
}

export function saveAttributes(attributes) {
	return apiFetch("/api/settings/attributes", { method: "PUT", body: { attributes } });
}

// "Write with AI" (one monthly AI credit per answer).
export function getAiWriterStatus() {
	return apiFetch("/api/products/ai-description/status");
}

export function writeDescriptionWithAi(body) {
	return apiFetch("/api/products/ai-description", { method: "POST", body });
}
