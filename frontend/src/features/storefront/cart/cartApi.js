import { apiFetch } from "@/lib/api";

// items: [{ productId, quantity }]
export function quoteCart(slug, items, couponCode) {
	return apiFetch(`/api/public/stores/${slug}/cart/quote`, {
		method: "POST",
		body: { items, couponCode },
	});
}

export function placeOrder(slug, body) {
	return apiFetch(`/api/public/stores/${slug}/orders`, { method: "POST", body });
}

export function trackCheckout(slug, body) {
	return apiFetch(`/api/public/stores/${slug}/cart/track`, { method: "POST", body });
}

export function cancelCardPayment(slug, orderId, token) {
	return apiFetch(`/api/public/stores/${slug}/orders/${orderId}/cancel-payment`, {
		method: "POST",
		body: { token },
	});
}
