import { apiFetch } from "@/lib/api";

export function getDashboardSummary() {
	return apiFetch("/api/dashboard/summary");
}
