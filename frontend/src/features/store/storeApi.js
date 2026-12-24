import { apiFetch } from "@/lib/api";

export function createStore({ name }) {
	return apiFetch("/api/stores", {
		method: "POST",
		body: { name },
	});
}

export function getMyStore() {
	return apiFetch("/api/stores/me");
}

// AI store name ideas (onboarding).
export function getNameIdeasStatus() {
	return apiFetch("/api/stores/name-ideas/status");
}

export function suggestStoreNames({ idea, avoid = [] }) {
	return apiFetch("/api/stores/name-ideas", { method: "POST", body: { idea, avoid } });
}
