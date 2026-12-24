"use client";

import { createContext, useCallback, useEffect, useState } from "react";
import { getMe, logout } from "./authApi";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
	const [user, setUser] = useState(null);
	const [needsOnboarding, setNeedsOnboarding] = useState(false);
	const [loading, setLoading] = useState(true);

	const refresh = useCallback(async () => {
		try {
			const data = await getMe();
			setUser(data.user);
			setNeedsOnboarding(data.needsOnboarding);
		} catch (err) {
			setUser(null);
			setNeedsOnboarding(false);
			if (err.status !== 401) console.error("Could not load session:", err);
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		refresh();
	}, [refresh]);

	async function signOut() {
		await logout();
		setUser(null);
		setNeedsOnboarding(false);
	}

	return (
		<AuthContext.Provider
			value={{ user, needsOnboarding, loading, refresh, signOut }}
		>
			{children}
		</AuthContext.Provider>
	);
}
