"use client";

import { useEffect, useState } from "react";
import { useCart } from "./CartProvider";
import { quoteCart } from "./cartApi";

// Live prices, stock and totals from the server for the current cart.
export function useCartQuote(slug, couponCode = "") {
	const { items, ready } = useCart();
	const [quote, setQuote] = useState(null);
	const [error, setError] = useState("");
	const key = JSON.stringify(items.map((i) => [i.productId, i.variantId ?? null, i.quantity]));

	useEffect(() => {
		if (!ready) return;
		const list = JSON.parse(key).map(([productId, variantId, quantity]) => ({ productId, variantId, quantity }));
		if (list.length === 0) {
			// eslint-disable-next-line react-hooks/set-state-in-effect
			setQuote({ items: [], problems: [], subtotal: 0, deliveryFee: 0, total: 0, freeDeliveryOver: null });
			return;
		}
		let cancelled = false;
		quoteCart(slug, list, couponCode || undefined)
			.then((q) => {
				if (!cancelled) {
					setQuote(q);
					setError("");
				}
			})
			.catch((err) => {
				if (!cancelled) setError(err.message);
			});
		return () => {
			cancelled = true;
		};
	}, [slug, key, ready, couponCode]);

	return { quote, error, loading: !ready || (!quote && !error) };
}
