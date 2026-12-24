import { apiFetch } from "@/lib/api";

export const listPosts = () => apiFetch("/api/content/blog");
export const getPost = (id) => apiFetch(`/api/content/blog/${id}`);
export const createPost = (body) => apiFetch("/api/content/blog", { method: "POST", body });
export const updatePost = (id, body) => apiFetch(`/api/content/blog/${id}`, { method: "PUT", body });
export const deletePost = (id) => apiFetch(`/api/content/blog/${id}`, { method: "DELETE" });
