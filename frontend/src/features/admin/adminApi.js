import { apiFetch } from "@/lib/api";

const qs = (params) => {
	const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
	return s ? `?${s}` : "";
};

export const getStats = () => apiFetch("/api/admin/stats");
export const listStores = (params = {}) => apiFetch(`/api/admin/stores${qs(params)}`);
export const setStoreStatus = (id, status) =>
	apiFetch(`/api/admin/stores/${id}/status`, { method: "PATCH", body: { status } });
export const setStorePlan = (id, plan) =>
	apiFetch(`/api/admin/stores/${id}/plan`, { method: "PATCH", body: { plan } });
export const listPlans = () => apiFetch("/api/admin/plans");
export const updatePlan = (key, body) => apiFetch(`/api/admin/plans/${key}`, { method: "PUT", body });
