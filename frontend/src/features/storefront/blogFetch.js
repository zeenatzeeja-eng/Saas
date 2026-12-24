import { cache } from "react";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

export const getPublicPosts = cache(async function getPublicPosts(slug, page = 1) {
	const res = await fetch(`${API_URL}/api/public/stores/${slug}/blog?page=${page}`, { cache: "no-store" });
	if (res.status === 404) return null;
	if (!res.ok) throw new Error("Could not load blog");
	return res.json();
});

export const getPublicPost = cache(async function getPublicPost(slug, postSlug) {
	const res = await fetch(`${API_URL}/api/public/stores/${slug}/blog/${encodeURIComponent(postSlug)}`, { cache: "no-store" });
	if (res.status === 404) return null;
	if (!res.ok) throw new Error("Could not load post");
	return (await res.json()).post;
});

export const postDate = (iso) =>
	new Date(iso).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Karachi" });
