import { apiFetch } from "@/lib/api";

export function register({ name, email, password }) {
	return apiFetch("/api/auth/register", {
		method: "POST",
		body: { name, email, password },
	});
}

export function login({ email, password }) {
	return apiFetch("/api/auth/login", {
		method: "POST",
		body: { email, password },
	});
}

export function logout() {
	return apiFetch("/api/auth/logout", { method: "POST" });
}

export function getMe() {
	return apiFetch("/api/auth/me");
}

export function forgotPassword(email) {
	return apiFetch("/api/auth/forgot-password", { method: "POST", body: { email } });
}

export function resetPassword(token, password) {
	return apiFetch("/api/auth/reset-password", { method: "POST", body: { token, password } });
}
