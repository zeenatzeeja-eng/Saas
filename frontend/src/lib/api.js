// Browser: same-origin "/api/..." (src/proxy.js passes it on to the backend),
// so the login cookie belongs to this site and is never a third-party cookie.
// Server (pages rendered by Next): straight to the backend.
const API_URL = typeof window === "undefined" ? process.env.NEXT_PUBLIC_API_URL : "";

export class AppError extends Error {
	constructor(message, status, code, requiredPlan = null) {
		super(message);
		this.name = "AppError";
		this.status = status;
		this.code = code;
		// Plan locks: which plan unlocks this ("pro", "business").
		this.requiredPlan = requiredPlan;
	}
}

// Fired when the API says the store is suspended, so the dashboard can lock itself.
export const STORE_SUSPENDED_EVENT = "store-suspended";

export async function apiFetch(path, options = {}) {
	const isForm = options.body instanceof FormData;
	const response = await fetch(`${API_URL}${path}`, {
		method: options.method ?? "GET",
		credentials: "include",
		// FormData: browser sets Content-Type (with the boundary) by itself.
		headers:
			options.body && !isForm ? { "Content-Type": "application/json" } : {},
		body: options.body
			? isForm
				? options.body
				: JSON.stringify(options.body)
			: undefined,
	});
	const data = await response.json().catch(() => null);

	if (!response.ok) {
		const code = data?.error?.code;
		if (code === "STORE_SUSPENDED" && typeof window !== "undefined") {
			window.dispatchEvent(new Event(STORE_SUSPENDED_EVENT));
		}
		throw new AppError(
			data?.error?.message ?? "Something went wrong",
			response.status,
			code,
			data?.error?.requiredPlan ?? null,
		);
	}
	return data;
}
