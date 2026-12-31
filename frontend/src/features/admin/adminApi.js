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

// Plan payments by bank transfer / JazzCash.
export const listPayments = (params = {}) => apiFetch(`/api/admin/payments${qs(params)}`);
export const approvePayment = (id) => apiFetch(`/api/admin/payments/${id}/approve`, { method: "POST" });
export const rejectPayment = (id, reason) =>
	apiFetch(`/api/admin/payments/${id}/reject`, { method: "POST", body: { reason } });
export const getManualSettings = () => apiFetch("/api/admin/settings/manual-payment");
export const saveManualSettings = (body) => apiFetch("/api/admin/settings/manual-payment", { method: "PUT", body });
