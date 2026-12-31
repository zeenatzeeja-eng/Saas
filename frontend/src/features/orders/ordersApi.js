import { apiFetch } from "@/lib/api";

// params: status, q, page, limit
export function listOrders(params = {}) {
	const query = new URLSearchParams();
	for (const key of ["status", "q", "page", "limit"]) {
		if (params[key]) query.set(key, String(params[key]));
	}
	const qs = query.toString();
	return apiFetch(`/api/orders${qs ? `?${qs}` : ""}`);
}

export function getOrder(id) {
	return apiFetch(`/api/orders/${id}`);
}

export function updateOrderStatus(id, status, note = "") {
	return apiFetch(`/api/orders/${id}/status`, { method: "PATCH", body: { status, note } });
}

export function getDelivery() {
	return apiFetch("/api/storefront/delivery");
}

export function saveDelivery(delivery) {
	return apiFetch("/api/storefront/delivery", { method: "PUT", body: delivery });
}

export function createManualOrder(body) {
	return apiFetch("/api/orders", { method: "POST", body });
}

export function updateReturn(id, body) {
	return apiFetch(`/api/orders/${id}/return`, { method: "PATCH", body });
}

export function listReturns(params = {}) {
	const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
	return apiFetch(`/api/orders/returns${qs ? `?${qs}` : ""}`);
}

export function listAbandoned(page = 1) {
	return apiFetch(`/api/orders/abandoned?page=${page}`);
}

export function markReminded(id) {
	return apiFetch(`/api/orders/abandoned/${id}/reminded`, { method: "POST" });
}

export function dismissAbandoned(id) {
	return apiFetch(`/api/orders/abandoned/${id}`, { method: "DELETE" });
}

export function listCustomers(params = {}) {
	const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
	return apiFetch(`/api/orders/customers${qs ? `?${qs}` : ""}`);
}

export function getSettings() {
	return apiFetch("/api/settings");
}

export function saveSettings(body) {
	return apiFetch("/api/settings", { method: "PUT", body });
}

// Premium settings (Pro / Business; the server checks the plan).
export function saveBranding(body) {
	return apiFetch("/api/settings/branding", { method: "PUT", body });
}

export function saveTracking(body) {
	return apiFetch("/api/settings/tracking", { method: "PUT", body });
}

export function uploadLogo(file) {
	const body = new FormData();
	body.append("image", file);
	return apiFetch("/api/settings/logo", { method: "POST", body });
}

export function removeLogo() {
	return apiFetch("/api/settings/logo", { method: "DELETE" });
}
