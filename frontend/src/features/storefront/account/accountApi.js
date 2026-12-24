import { apiFetch } from "@/lib/api";

const base = (slug) => `/api/public/stores/${slug}/account`;

export const getMe = (slug) => apiFetch(`${base(slug)}/me`);
export const register = (slug, body) => apiFetch(`${base(slug)}/register`, { method: "POST", body });
export const login = (slug, body) => apiFetch(`${base(slug)}/login`, { method: "POST", body });
export const logout = (slug) => apiFetch(`${base(slug)}/logout`, { method: "POST" });
export const myOrders = (slug, page = 1) => apiFetch(`${base(slug)}/orders?page=${page}`);
export const myOrder = (slug, id) => apiFetch(`${base(slug)}/orders/${id}`);
export const requestReturn = (slug, id, reason) =>
	apiFetch(`${base(slug)}/orders/${id}/return`, { method: "POST", body: { reason } });
export const forgotPassword = (slug, email) =>
	apiFetch(`${base(slug)}/forgot-password`, { method: "POST", body: { email } });
export const resetPassword = (slug, token, password) =>
	apiFetch(`${base(slug)}/reset-password`, { method: "POST", body: { token, password } });
