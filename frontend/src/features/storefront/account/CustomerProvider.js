"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as api from "./accountApi";

const CustomerContext = createContext(null);

// The logged-in shopper for one store (each store has its own accounts).
export function CustomerProvider({ slug, children }) {
	const [customer, setCustomer] = useState(null);
	const [loading, setLoading] = useState(true);

	const refresh = useCallback(async () => {
		try {
			const d = await api.getMe(slug);
			setCustomer(d.customer);
		} catch {
			setCustomer(null);
		} finally {
			setLoading(false);
		}
	}, [slug]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		refresh();
	}, [refresh]);

	const value = useMemo(
		() => ({
			customer,
			loading,
			async login(body) {
				const d = await api.login(slug, body);
				setCustomer(d.customer);
			},
			async register(body) {
				const d = await api.register(slug, body);
				setCustomer(d.customer);
			},
			async logout() {
				await api.logout(slug);
				setCustomer(null);
			},
		}),
		[customer, loading, slug],
	);

	return <CustomerContext.Provider value={value}>{children}</CustomerContext.Provider>;
}

export function useCustomer() {
	const value = useContext(CustomerContext);
	if (!value) throw new Error("useCustomer must be used inside <CustomerProvider>");
	return value;
}
