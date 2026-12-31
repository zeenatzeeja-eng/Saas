"use client";

import { createContext, useEffect, useState } from "react";
import { getMyStore } from "./storeApi";
import { STORE_SUSPENDED_EVENT } from "@/lib/api";

export const StoreContext = createContext(null);

// Store ka data ek baar mangwa kar shell ke sab hisson ko deta hai.
export function StoreProvider({ children }) {
	const [store, setStore] = useState(null);
	const [error, setError] = useState("");

	// Pages that change the store (e.g. a new plan) call this so the shell updates too.
	async function reloadStore() {
		const data = await getMyStore();
		setStore(data.store);
	}

	useEffect(() => {
		let cancelled = false; // page chhod diya to purana jawab state mein na likho
		getMyStore()
			.then((data) => {
				if (!cancelled) setStore(data.store);
			})
			.catch((err) => {
				if (!cancelled) setError(err.message);
			});
		// Store suspended while the dashboard is open: show the locked screen.
		function onSuspended() {
			setStore((prev) => (prev ? { ...prev, status: "suspended" } : prev));
		}
		window.addEventListener(STORE_SUSPENDED_EVENT, onSuspended);
		return () => {
			cancelled = true;
			window.removeEventListener(STORE_SUSPENDED_EVENT, onSuspended);
		};
	}, []);

	return (
		<StoreContext.Provider value={{ store, error, reloadStore }}>
			{children}
		</StoreContext.Provider>
	);
}
