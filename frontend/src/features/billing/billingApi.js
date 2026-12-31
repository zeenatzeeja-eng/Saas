import { apiFetch } from "@/lib/api";

export const getBilling = () => apiFetch("/api/billing");
// { url } -> go to Stripe Checkout; { changed, billing } -> plan switched in place.
export const choosePlan = (plan) => apiFetch("/api/billing/checkout", { method: "POST", body: { plan } });
export const syncCheckout = (sessionId) => apiFetch("/api/billing/checkout/sync", { method: "POST", body: { sessionId } });
export const openPortal = () => apiFetch("/api/billing/portal", { method: "POST" });
// Bank transfer / JazzCash receipt: FormData with plan, method, reference and "image".
export const submitManualPayment = (formData) => apiFetch("/api/billing/manual", { method: "POST", body: formData });
