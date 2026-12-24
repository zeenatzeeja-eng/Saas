"use client";

import { useEffect } from "react";
import { useCart } from "./CartProvider";

// Empties the cart once a card order is confirmed paid (COD clears at checkout).
export function ClearCart() {
	const { clear, ready } = useCart();
	useEffect(() => {
		if (ready) clear();
	}, [ready, clear]);
	return null;
}
