"use client";

import { useEffect, useState } from "react";

// Returns value only after it has stopped changing for `delay` ms,
// so typing in a search box sends one request instead of one per key.
export function useDebouncedValue(value, delay = 300) {
	const [debounced, setDebounced] = useState(value);
	useEffect(() => {
		const id = setTimeout(() => setDebounced(value), delay);
		return () => clearTimeout(id);
	}, [value, delay]);
	return debounced;
}
