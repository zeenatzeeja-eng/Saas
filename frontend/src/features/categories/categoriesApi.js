import { apiFetch } from "@/lib/api";

export function listCategories() {
	return apiFetch("/api/categories");
}

// Create and update send FormData, because they can carry an image file.
export function createCategory(formData) {
	return apiFetch("/api/categories", { method: "POST", body: formData });
}

export function updateCategory(id, formData) {
	return apiFetch(`/api/categories/${id}`, { method: "PATCH", body: formData });
}

export function deleteCategory(id) {
	return apiFetch(`/api/categories/${id}`, { method: "DELETE" });
}
