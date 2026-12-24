import { apiFetch } from "@/lib/api";

export const listCoupons = () => apiFetch("/api/coupons");
export const createCoupon = (body) => apiFetch("/api/coupons", { method: "POST", body });
export const updateCoupon = (id, body) => apiFetch(`/api/coupons/${id}`, { method: "PUT", body });
export const deleteCoupon = (id) => apiFetch(`/api/coupons/${id}`, { method: "DELETE" });
