"use client";

import { useContext } from "react";
import { AuthContext } from "./AuthProvider";

// Ye ek "hook" hai: ek chhota function jo React ka kuch use karta hai (yahan useContext).
// Naam "use" se shuru hona zaroori hai, ye React ka rule hai.
export function useAuth() {
	// AuthProvider ne jo "dabba" (AuthContext) banaya tha, usme se value nikalo.
	// Ye wahi { user, needsOnboarding, loading, refresh, signOut } hai.
	const value = useContext(AuthContext);

	// Agar value null hai to is component ke upar AuthProvider laga hi nahi.
	// Ye galti jaldi pakadne ke liye: warna baad mein "user undefined" jaisa
	// samajh na aane wala error aata.
	if (value === null) {
		throw new Error("useAuth must be used inside <AuthProvider>");
	}

	return value;
}
