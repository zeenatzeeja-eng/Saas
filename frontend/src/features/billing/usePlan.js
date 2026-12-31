"use client";

import { useStore } from "@/features/store/useStore";

// The seller's current plan for any dashboard page. These checks only decide what
// the dashboard shows; the backend (accessService) is the real lock.
export function usePlan() {
	const { store } = useStore();
	const plan = store?.plan ?? null;
	return {
		plan,
		loading: !store,
		can: (feature) => Boolean(plan?.features?.[feature]),
		// A number, or null = unlimited.
		limit: (key) => (plan ? plan.limits[key] : 0),
	};
}
