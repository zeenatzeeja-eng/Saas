import { apiFetch } from "@/lib/api";

export const listMedia = (page = 1, limit = 30) => apiFetch(`/api/content/media?page=${page}&limit=${limit}`);
export const deleteMedia = (id) => apiFetch(`/api/content/media/${id}`, { method: "DELETE" });
export function uploadMedia(file) {
	const body = new FormData();
	body.append("image", file);
	return apiFetch("/api/content/media", { method: "POST", body });
}
