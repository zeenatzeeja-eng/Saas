"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const CartContext = createContext(null);
export const MAX_QUANTITY = 20;

const storageKey = (slug) => `cart:${slug}`;

// One cart line per product + variant.
export const lineKey = (productId, variantId) => `${productId}:${variantId ?? ""}`;

function read(slug) {
	try {
		const parsed = JSON.parse(localStorage.getItem(storageKey(slug)) ?? "[]");
		return Array.isArray(parsed)
			? parsed
					.filter((i) => i?.productId && i.quantity > 0)
					.map((i) => ({ variantId: null, variantTitle: null, ...i, key: lineKey(i.productId, i.variantId) }))
			: [];
	} catch {
		return [];
	}
}

// Cart for one store, kept in the browser (localStorage) so it survives reloads.
// Name, price and image are only for display: the server re-prices at checkout.
export function CartProvider({ slug, children }) {
	const [items, setItems] = useState([]);
	const [ready, setReady] = useState(false);

	// Load after mount (localStorage does not exist on the server), and follow other tabs.
	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setItems(read(slug));
		setReady(true);
		function onStorage(e) {
			if (e.key === storageKey(slug)) setItems(read(slug));
		}
		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, [slug]);

	const save = useCallback(
		(updater) => {
			setItems((prev) => {
				const next = updater(prev).filter((i) => i.quantity > 0);
				localStorage.setItem(storageKey(slug), JSON.stringify(next));
				return next;
			});
		},
		[slug],
	);

	const value = useMemo(
		() => ({
			items,
			ready,
			count: items.reduce((n, i) => n + i.quantity, 0),
			// product: { productId, variantId?, variantTitle?, name, price, image }
			add(product, quantity = 1) {
				const key = lineKey(product.productId, product.variantId);
				save((prev) => {
					const found = prev.find((i) => i.key === key);
					if (!found) {
						return [...prev, { variantId: null, variantTitle: null, ...product, key, quantity: Math.min(quantity, MAX_QUANTITY) }];
					}
					return prev.map((i) =>
						i.key === key ? { ...i, ...product, key, quantity: Math.min(i.quantity + quantity, MAX_QUANTITY) } : i,
					);
				});
			},
			setQuantity(key, quantity) {
				save((prev) =>
					prev.map((i) => (i.key === key ? { ...i, quantity: Math.max(0, Math.min(quantity, MAX_QUANTITY)) } : i)),
				);
			},
			remove(key) {
				save((prev) => prev.filter((i) => i.key !== key));
			},
			clear() {
				save(() => []);
			},
		}),
		[items, ready, save],
	);

	return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
	const value = useContext(CartContext);
	if (!value) throw new Error("useCart must be used inside <CartProvider>");
	return value;
}
